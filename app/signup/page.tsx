import { redirect } from 'next/navigation';

// Signup is now integrated into the login page as a tab toggle.
// This redirect ensures old/bookmarked /signup URLs still work correctly.
export default function SignupPage() {
  redirect('/login');
}
