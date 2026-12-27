/**
 * What a post list needs to show its author's designation ("Founder of ...", "... Expert"), read
 * from the account itself, as the profile page does. `user` is the alias of the users table.
 */
const authorDesignationColumns = (user) => `
        ${user}.role AS author_role,
        ${user}.company_name AS author_company_name,
        ${user}.industry AS author_industry,
        ${user}.years_experience AS author_years_experience`;

module.exports = { authorDesignationColumns };
