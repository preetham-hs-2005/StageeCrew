// Run after opening the page in a Playwright CLI session.
// npx --package @playwright/cli playwright-cli -s=review run-code --filename=scripts/audit-ui.js
async (page) => {
  if (!await page.evaluate(() => typeof window.axe === "object")) {
    await page.addInitScript({path: "frontend/node_modules/axe-core/axe.min.js"});
    await page.reload();
    await page.waitForLoadState("networkidle");
  }
  return await page.evaluate(async () => {
    const audit = await axe.run(document, {
      runOnly: {type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"]},
    });
    const screen = location.pathname.startsWith("/r/")
      ? "invitation"
      : location.pathname.endsWith("/guests")
        ? "guests"
        : document.querySelector(".plan")
          ? "plan-" + document.querySelector(".tabs .current")?.textContent.toLowerCase()
          : location.pathname === "/events" ? "library"
          : location.pathname === "/login" ? "login"
          : location.pathname === "/register" ? "register"
          : location.pathname === "/reset-password" ? "password-reset" : "home";
    return {
      screen, origin: location.origin, checkedAt: new Date().toISOString(),
      viewport: {width: innerWidth, height: innerHeight},
      passedRules: audit.passes.length,
      violations: audit.violations.map(v => ({
        id: v.id, impact: v.impact, description: v.description, helpUrl: v.helpUrl,
        targets: v.nodes.map(n => n.target), failures: v.nodes.map(n => n.failureSummary),
      })),
      needsManualReview: audit.incomplete.map(v => ({id: v.id, nodes: v.nodes.length})),
    };
  });
}
