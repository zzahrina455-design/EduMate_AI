import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const USER_ROLES = new Set(['siswa', 'student', 'mahasiswa', 'dosen']);

function getRoleFromToken(token: string): string | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = parts[1];
    const decodedPayload = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf-8')
    );
    return typeof decodedPayload.role === 'string'
      ? decodedPayload.role.toLowerCase()
      : null;
  } catch {
    return null;
  }
}

export default function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (
    pathname === '/login' ||
    pathname === '/register' ||
    pathname.startsWith('/api/') ||
    pathname.startsWith('/_next') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get('access_token')?.value;

  if (!token) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  const role = getRoleFromToken(token);

  if (!role) {
    const response = NextResponse.redirect(new URL('/login', request.url));
    response.cookies.delete('access_token');
    return response;
  }

  // Proteksi halaman Admin: hanya role 'admin'
  if (pathname.startsWith('/admin')) {
    if (role !== 'admin') {
      return redirectToDashboard(role, request);
    }
  }

  // Proteksi halaman User (/student): hanya siswa, mahasiswa, dosen
  if (pathname.startsWith('/student')) {
    if (!USER_ROLES.has(role)) {
      return redirectToDashboard(role, request);
    }
  }

  return NextResponse.next();
}

function redirectToDashboard(role: string, request: NextRequest) {
  if (role === 'admin') {
    return NextResponse.redirect(new URL('/admin/dashboard', request.url));
  }
  if (USER_ROLES.has(role)) {
    return NextResponse.redirect(new URL('/student', request.url));
  }

  const response = NextResponse.redirect(new URL('/login', request.url));
  response.cookies.delete('access_token');
  return response;
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/student/:path*',
  ],
};