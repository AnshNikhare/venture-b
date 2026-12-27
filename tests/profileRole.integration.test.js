const request = require('supertest');
const jwt = require('jsonwebtoken');
const { app } = require('../server');
const pool = require('../db');

const ROLES = ['explorer', 'expert', 'entrepreneur'];
const COMPLETE = { company_name: 'Acme', industry: 'SaaS', years_experience: '5' };

jest.setTimeout(30000);

describe('Changing the role of a profile', () => {
  let id;
  let token;

  const store = (role, values = {}) => pool.query(
    'UPDATE users SET role=$2, company_name=$3, industry=$4, years_experience=$5, bio=$6, location=$7 WHERE id=$1',
    [id, role, values.company_name ?? null, values.industry ?? null, values.years_experience ?? null, 'My bio', 'Pune']
  );
  const stored = async () => (await pool.query(
    'SELECT role, company_name, industry, years_experience, bio, location FROM users WHERE id=$1', [id])).rows[0];
  const put = (body) => request(app).put('/api/profile').set('Authorization', `Bearer ${token}`).send(body);

  beforeAll(async () => {
    const { rows } = await pool.query(
      `INSERT INTO users (email, password, full_name, username, role, is_verified)
       VALUES ($1, 'x', 'Role Tester', 'Role Tester', 'explorer', TRUE) RETURNING id`,
      [`role_${Date.now()}@example.com`]
    );
    id = rows[0].id;
    token = jwt.sign({ userId: id }, process.env.JWT_SECRET || 'secret');
  });

  afterAll(() => pool.query('DELETE FROM users WHERE id = $1', [id]));

  const transitions = ROLES.flatMap((from) => ROLES.filter((to) => to !== from).map((to) => [from, to]));

  test.each(transitions)('%s to %s keeps everything else', async (from, to) => {
    await store(from, COMPLETE);
    const res = await put({ role: to });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ role: to, ...COMPLETE, bio: 'My bio', location: 'Pune' });
    expect(await stored()).toEqual({ role: to, ...COMPLETE, bio: 'My bio', location: 'Pune' });
  });

  test.each([null, '', '  '])('only the new role decides whether a company is needed (company: %j)', async (company_name) => {
    const values = { ...COMPLETE, company_name };
    for (const [from, to] of transitions) {
      await store(from, values);
      const res = await put({ role: to });
      expect([from, to, res.status]).toEqual([from, to, to === 'entrepreneur' ? 400 : 200]);
      if (to === 'entrepreneur') expect(res.body.error.code).toBe('COMPANY_REQUIRED');
      expect((await stored()).role).toBe(to === 'entrepreneur' ? from : to);
    }
  });

  test('an expert needs an industry and years of experience', async () => {
    await store('explorer');
    expect((await put({ role: 'expert' })).body.error.code).toBe('INDUSTRY_REQUIRED');
    expect((await put({ role: 'expert', industry: 'SaaS' })).body.error.code).toBe('EXPERIENCE_REQUIRED');
    expect((await put({ role: 'expert', industry: 'SaaS', yearsExperience: '0' })).status).toBe(200);
  });

  test('an entrepreneur cannot clear the company, other roles do not lose it', async () => {
    await store('entrepreneur', COMPLETE);
    expect((await put({ companyName: '' })).status).toBe(400);
    expect((await put({ role: 'explorer', companyName: null })).status).toBe(200);
    expect((await stored()).company_name).toBe('Acme');
  });

  test('editing the bio leaves the role alone, and can clear the bio', async () => {
    await store('expert', COMPLETE);
    expect((await put({ bio: '' })).status).toBe(200);
    expect(await stored()).toEqual({ role: 'expert', ...COMPLETE, bio: '', location: 'Pune' });
  });

  test('simultaneous updates never leave a role without what it needs', async () => {
    await store('explorer');
    const bodies = [
      { role: 'entrepreneur', companyName: 'One' }, { role: 'explorer' },
      { role: 'expert', industry: 'SaaS', yearsExperience: '3' }, { bio: 'new' }, { role: 'entrepreneur' }, { role: 'expert' },
    ];
    const results = await Promise.all([...bodies, ...bodies, ...bodies].map(put));
    expect(results.every(({ status }) => status === 200 || status === 400)).toBe(true);
    const profile = await stored();
    expect(profile.bio).toBe('new');
    if (profile.role === 'entrepreneur') expect(profile.company_name).toBe('One');
    if (profile.role === 'expert') expect(profile).toMatchObject({ industry: 'SaaS', years_experience: '3' });
  });

  test('a role that cannot be chosen is refused', async () => {
    await store('explorer');
    expect((await put({ role: 'admin' })).body.error.code).toBe('INVALID_ROLE');
  });
});
