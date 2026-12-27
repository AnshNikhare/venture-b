const pool = require('../db');
const { publishChatEvent, likesReceivedKey } = require('../socket/chatEvents');

/** How many likes the posts of `user` have, as SQL. Counts the likes themselves, one for each person and post. */
const likesReceivedSql = (user) => `(
  SELECT COUNT(*)::int FROM posts liked_post JOIN post_likes received ON received.post_id = liked_post.id
  WHERE liked_post.author_id = ${user})`;

const announcing = new Map(); // userId -> whether something changed again meanwhile

/**
 * Tells everybody who looks at this user's profile the current total. Call it after the change was
 * saved. It sends the total and not a difference, so an event that is lost or repeated does no harm.
 * Totals of one user are read one after the other, so an older one never arrives last.
 */
async function announceLikesReceived(userId) {
  if (!userId) return;
  const id = String(userId);
  if (announcing.has(id)) {
    announcing.set(id, true);
    return;
  }
  try {
    do {
      announcing.set(id, false);
      const { rows: [row] } = await pool.query(`SELECT ${likesReceivedSql('$1')} AS total`, [id]);
      await publishChatEvent({
        target: likesReceivedKey(id),
        event: 'likesReceived',
        payload: { userId: id, likesReceived: row.total },
      });
    } while (announcing.get(id));
  } catch (err) {
    console.error('Could not announce the likes received:', err.message);
  } finally {
    announcing.delete(id);
  }
}

module.exports = { likesReceivedSql, announceLikesReceived };
