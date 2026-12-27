const NDA_VALIDITY_YEARS = 2;

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Parses a Date, 'YYYY-MM-DD' UTC calendar string, or ISO timestamp into a UTC Date.
 */
function parseUtcDateInput(value) {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      throw new Error('Invalid NDA Date object.');
    }
    return new Date(value.getTime());
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    const dateOnlyMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dateOnlyMatch) {
      const year = Number(dateOnlyMatch[1]);
      const month = Number(dateOnlyMatch[2]) - 1;
      const day = Number(dateOnlyMatch[3]);
      const parsed = new Date(Date.UTC(year, month, day, 0, 0, 0, 0));
      if (
        Number.isNaN(parsed.getTime()) ||
        parsed.getUTCFullYear() !== year ||
        parsed.getUTCMonth() !== month ||
        parsed.getUTCDate() !== day
      ) {
        throw new Error(`Invalid NDA calendar date: ${value}`);
      }
      return parsed;
    }

    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  throw new Error(`Invalid NDA timestamp input: ${String(value)}`);
}

/**
 * Computes the authoritative 2-calendar-year NDA expiration timestamp in UTC.
 * Leap-day signings (Feb 29) clamp cleanly to Feb 28 in non-leap target years.
 */
function computeNdaValidUntil(signedAtInput) {
  const signedDate = parseUtcDateInput(signedAtInput);
  const targetYear = signedDate.getUTCFullYear() + NDA_VALIDITY_YEARS;
  const month = signedDate.getUTCMonth();
  let day = signedDate.getUTCDate();

  if (month === 1 && day === 29 && !isLeapYear(targetYear)) {
    day = 28;
  }

  return new Date(
    Date.UTC(
      targetYear,
      month,
      day,
      signedDate.getUTCHours(),
      signedDate.getUTCMinutes(),
      signedDate.getUTCSeconds(),
      signedDate.getUTCMilliseconds()
    )
  );
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatNdaDateHuman(dateInput) {
  const d = parseUtcDateInput(dateInput);
  return `${d.getUTCDate()} ${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function formatNdaIsoDate(dateInput) {
  const d = parseUtcDateInput(dateInput);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function formatNdaTimeUtc(dateInput) {
  const d = parseUtcDateInput(dateInput);
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())} UTC`;
}

const istFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/**
 * A moment as the NDA prints it, in Indian Standard Time. The date belongs to the
 * time: from 18:30 UTC on it is already the next day in India.
 */
function formatNdaIst(dateInput) {
  const parts = Object.fromEntries(
    istFormat.formatToParts(parseUtcDateInput(dateInput)).map(({ type, value }) => [type, value])
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}:${parts.second} IST`,
  };
}

function buildNdaValidityMetadata(signedAtInput, validUntilInput = null) {
  const signedAtDate = parseUtcDateInput(signedAtInput);
  const validUntilDate =
    validUntilInput !== null && validUntilInput !== undefined && validUntilInput !== ''
      ? parseUtcDateInput(validUntilInput)
      : computeNdaValidUntil(signedAtDate);
  const signingIst = formatNdaIst(signedAtDate);

  return {
    signedAtDate,
    signedAtIso: signedAtDate.toISOString(),
    signedDateIso: formatNdaIsoDate(signedAtDate),
    signedTimeUtc: formatNdaTimeUtc(signedAtDate),
    signedDateIst: signingIst.date,
    signedTimeIst: signingIst.time,
    // Shown in the document next to the signing time, so in the same time zone
    signedDisplayDate: formatNdaDateHuman(signingIst.date),
    validUntilDate,
    validUntilIso: validUntilDate.toISOString(),
    validUntilDateIso: formatNdaIsoDate(validUntilDate),
    validUntilDisplayDate: formatNdaDateHuman(formatNdaIst(validUntilDate).date),
  };
}

module.exports = {
  NDA_VALIDITY_YEARS,
  isLeapYear,
  parseUtcDateInput,
  computeNdaValidUntil,
  formatNdaDateHuman,
  formatNdaIsoDate,
  formatNdaTimeUtc,
  formatNdaIst,
  buildNdaValidityMetadata,
};

