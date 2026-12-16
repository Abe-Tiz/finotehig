export function dashboardPathFor(userType) {
  switch (userType) {
    case 'admin':     return '/app/admin/dashboard';
    case 'support':   return '/app/support/dashboard';
    case 'moderator': return '/app/moderator/dashboard';
    case 'lawyer':    return '/app/lawyer/dashboard';
    case 'customer':
    default:          return '/app/customer/dashboard';
  }
}
