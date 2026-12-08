// POST /api/auth/logout
import { logout } from '../controller';

export async function POST(req: Request) {
  return logout(req);
}
