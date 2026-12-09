const eventPattern = /^\/events\/([\da-f]{32})(\/guests)?$/;
const invitationPattern = /^\/r\/([\da-f]{32})$/;
const publicRoutes = {
  "/": { page: "home", title: "StageCrew" },
  "/login": { page: "auth", mode: "login", title: "Sign in | StageCrew" },
  "/register": {
    page: "auth",
    mode: "register",
    title: "Create account | StageCrew",
  },
  "/reset-password": {
    page: "auth",
    mode: "reset",
    title: "Reset password | StageCrew",
  },
  "/events": {
    page: "events",
    protected: true,
    title: "My events | StageCrew",
  },
};

export function resolveRoute(path) {
  if (publicRoutes[path]) return publicRoutes[path];
  const invitation = path.match(invitationPattern);
  if (invitation)
    return {
      page: "invitation",
      eventId: invitation[1],
      title: "Your invitation | StageCrew",
    };
  const event = path.match(eventPattern);
  if (event)
    return {
      page: "event",
      eventId: event[1],
      guestsOpen: Boolean(event[2]),
      protected: true,
      title: event[2] ? "Guest list | StageCrew" : "Event plan | StageCrew",
    };
  return { page: "not-found", title: "Page not found | StageCrew" };
}
