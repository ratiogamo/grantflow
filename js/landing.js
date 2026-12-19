// Preserve previously shared hash links without making the dashboard public.
const oldRoute = location.hash;
if (/^#\/(?:dashboard|matches|pipeline|profile|compliance|draft|(?:draft|opportunity)\/o[1-6])(?:\?|$)/.test(oldRoute)) {
  location.replace(`/login?next=${encodeURIComponent(`/app/${oldRoute}`)}`);
}
