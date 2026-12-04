// Browser only: the header that sends the logged-in admin's token with a
// dashboard request to /api. The token is stored at login (UserContext).
export const authHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem('token')}`,
});
