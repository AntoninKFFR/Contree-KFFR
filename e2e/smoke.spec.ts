import { expect, test, type Page } from "@playwright/test";
import { monitorBrowserErrors } from "./helpers/browserErrors";

async function startSoloGame(page: Page) {
  await page.getByRole("button", { name: "Commencer la partie" }).click();
  await expect(page.locator(".coinche-game-table")).toBeVisible();
}

test.describe("@smoke public production readiness", () => {
  test("@smoke rank emblems are optimized transparent PNG assets", async ({ page }) => {
    await page.goto("/");
    const assets = await page.evaluate(async () => Promise.all([
      "/ranks/debutant.png",
      "/ranks/pas-mauvais.png",
      "/ranks/sait-jouer.png",
      "/ranks/capot-de-capi.png",
    ].map(async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Canvas unavailable");
      context.drawImage(image, 0, 0);
      const cornerAlpha = context.getImageData(0, 0, 1, 1).data[3];
      const centerAlpha = context.getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1).data[3];
      return { src, width: image.naturalWidth, height: image.naturalHeight, cornerAlpha, centerAlpha };
    })));
    for (const asset of assets) {
      expect(asset).toMatchObject({ width: 1024, height: 1024, cornerAlpha: 0, centerAlpha: 255 });
    }
  });

  test("@smoke navbar music volume stays in sync with settings and playback", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/solo");
    const header = page.locator("header.coinche-global-header");
    await header.getByRole("button", { name: "Contrôles audio" }).click();
    const navbarVolume = header.getByRole("slider", { name: "Volume musique" });
    const audio = page.locator("audio[data-background-music]");
    await expect(navbarVolume).toBeVisible();
    await expect(navbarVolume).toHaveAttribute("min", "0");
    await expect(navbarVolume).toHaveAttribute("max", "100");
    await expect(navbarVolume).toHaveAttribute("step", "1");
    await expect(navbarVolume).toHaveValue("15");
    await navbarVolume.fill("40");
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).volume)).toBe(0.4);
    await header.getByRole("button", { name: "Lire la musique" }).click();
    await expect(header.getByRole("button", { name: "Mettre la musique en pause" })).toBeVisible();

    await navbarVolume.fill("0");
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).volume)).toBe(0);
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).paused)).toBe(false);
    await expect(header.getByRole("button", { name: "Mettre la musique en pause" })).toBeVisible();
    await navbarVolume.fill("100");
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).volume)).toBe(1);
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).paused)).toBe(false);
    await expect(header.getByRole("button", { name: "Mettre la musique en pause" })).toBeVisible();
    await navbarVolume.fill("40");
    await header.getByRole("button", { name: "Piste suivante" }).click();
    await expect(header.getByRole("button", { name: "Mettre la musique en pause" })).toBeVisible();
    await header.getByRole("button", { name: "Piste précédente" }).click();

    await header.getByRole("button", { name: "Menu Partie" }).click();
    await page.getByRole("complementary", { name: "Menu de partie" }).getByRole("button", { name: "Préférences" }).click();
    const dialog = page.getByRole("dialog", { name: "Préférences" });
    await dialog.getByRole("button", { name: "Son" }).click();
    await expect(dialog.getByRole("slider", { name: "Volume musique" })).toHaveValue("40");
    await expect(dialog.getByRole("slider", { name: "Volume des effets" })).toHaveValue("50");
    await dialog.getByRole("slider", { name: "Volume musique" }).fill("70");
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).volume)).toBe(0.7);
    await page.keyboard.press("Escape");
    await header.getByRole("button", { name: "Contrôles audio" }).click();
    await expect(navbarVolume).toHaveValue("70");
    await page.reload();
    await header.getByRole("button", { name: "Contrôles audio" }).click();
    await expect(navbarVolume).toHaveValue("70");
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).volume)).toBe(0.7);
    await expect(header.getByRole("button", { name: "Lire la musique" })).toBeVisible();

    await page.setViewportSize({ width: 844, height: 390 });
    await expect(navbarVolume).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.setViewportSize({ width: 375, height: 667 });
    await expect(navbarVolume).toBeVisible();
    await expect(header.getByRole("button", { name: "Menu Partie" })).toBeVisible();
    await expect(header.getByRole("switch", { name: "Activer le thème clair" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });

  test("@smoke audio popover exposes metadata and playback controls", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/");
    const header = page.locator("header.coinche-global-header");
    await expect(header.getByRole("button", { name: "Piste précédente" })).toHaveCount(0);
    await header.getByRole("button", { name: "Contrôles audio" }).click();
    const player = header.getByRole("dialog", { name: "Lecteur audio" });
    const previous = header.getByRole("button", { name: "Piste précédente" });
    const next = header.getByRole("button", { name: "Piste suivante" });
    const play = header.getByRole("button", { name: "Lire la musique" });

    await expect(player).toContainText("Echoes");
    await expect(player).toContainText("Allan");

    await previous.click();
    await expect(player).toContainText("Your way");
    await next.click();
    await next.click();
    await expect(player).toContainText("Ena");

    await play.click();
    await expect(header.getByRole("button", { name: "Mettre la musique en pause" })).toBeVisible();
    await header.getByRole("button", { name: "Mettre la musique en pause" }).click();
    await expect(header.getByRole("button", { name: "Lire la musique" })).toBeVisible();

    for (const viewport of [{ width: 844, height: 390 }, { width: 375, height: 667 }]) {
      await page.setViewportSize(viewport);
      await expect(player).toBeVisible();
      await expect(header.getByRole("button", { name: "Ouvrir le menu" })).toBeVisible();
      await expect(header.getByRole("switch", { name: "Activer le thème clair" })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(player).toHaveCount(0);
  });

  test("@smoke unified topbar exposes desktop links and a compact mobile panel", async ({ page }) => {
    test.setTimeout(90_000);
    const header = page.locator("header.coinche-global-header");
    const assertChrome = async () => {
      await expect(header).toBeVisible();
      await expect(header).toHaveCSS("height", "56px");
      await expect(header.getByRole("navigation", { name: "Navigation principale" })).toBeVisible();
      await expect(header.getByRole("link", { name: "Accueil", exact: true })).toBeVisible();
      await expect(header.getByRole("button", { name: /Jouer/ })).toBeVisible();
      await expect(header.getByRole("button", { name: /Entraînement/ })).toBeVisible();
      await expect(header.getByRole("link", { name: "Règles", exact: true })).toBeVisible();
      await expect(header.getByRole("button", { name: "Contrôles audio" })).toBeVisible();
      await expect(header.getByRole("button", { name: "Ouvrir le menu" })).toBeHidden();
      await expect(header.getByRole("switch", { name: "Activer le thème clair" })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    };

    await page.setViewportSize({ width: 1366, height: 768 });
    for (const route of ["/", "/multiplayer", "/leaderboard", "/friends", "/history", "/profile", "/rules", "/login"]) {
      await page.goto(route);
      await assertChrome();
      if (route === "/") await expect(header.getByRole("link", { name: "Accueil", exact: true })).toHaveAttribute("aria-current", "page");
      if (route === "/rules") await expect(header.getByRole("link", { name: "Règles", exact: true })).toHaveAttribute("aria-current", "page");
    }
    await expect(header.getByRole("link", { name: "Se connecter" })).toHaveAttribute("href", "/login");
    await expect(header.getByRole("link", { name: "Classement" })).toHaveCount(0);
    await expect(page.locator(".coinche-app-drawer")).toHaveCount(0);
    await page.goto("/");
    const playButton = header.getByRole("button", { name: /Jouer/ });
    await playButton.hover();
    const soloLink = header.getByRole("link", { name: "Solo", exact: true });
    await soloLink.hover();
    await expect(soloLink).toBeVisible();
    await expect(soloLink).toBeEnabled();
    await expect(soloLink).toHaveAttribute("href", "/solo");
    await expect(header.getByRole("link", { name: "Multijoueur", exact: true })).toHaveAttribute("href", "/multiplayer");
    await page.keyboard.press("Escape");
    await expect(soloLink).toHaveCount(0);
    await page.mouse.move(0, 200);
    await playButton.click();
    await expect(soloLink).toBeVisible();
    await playButton.click();
    await expect(soloLink).toHaveCount(0);
    await playButton.click();
    await page.getByRole("heading", { name: "Jouer", exact: true }).click();
    await expect(soloLink).toHaveCount(0);
    await playButton.focus();
    await page.keyboard.press("Enter");
    await expect(soloLink).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(soloLink).toHaveCount(0);

    for (const viewport of [{ width: 844, height: 390 }, { width: 390, height: 844 }, { width: 375, height: 667 }]) {
      await page.setViewportSize(viewport);
      await page.goto("/");
      await expect(header.getByRole("navigation", { name: "Navigation principale" })).toBeHidden();
      await header.getByRole("button", { name: "Ouvrir le menu" }).click();
      const mobile = page.getByRole("navigation", { name: "Navigation mobile" });
      await expect(mobile).toBeVisible();
      await expect(page.getByRole("dialog", { name: "Navigation KFFR" })).toHaveCSS("position", "fixed");
      await expect(mobile.getByRole("link", { name: "Solo", exact: true })).toBeVisible();
      if (viewport.width < 480) await expect(mobile.getByRole("link", { name: "Se connecter" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(mobile).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    }
  });

  test("@smoke training submenu works on desktop and mobile", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/rules");
    const header = page.locator("header.coinche-global-header");
    const desktop = header.getByRole("navigation", { name: "Navigation principale" });
    const training = desktop.getByRole("button", { name: /Entraînement/ });
    const play = desktop.getByRole("button", { name: /Jouer/ });
    const expectAnchorBelowHeader = async (id: string) => {
      const target = page.locator(`#${id}`);
      await expect(target).toBeInViewport();
      await expect.poll(async () => {
        const [headerBox, targetBox] = await Promise.all([header.boundingBox(), target.boundingBox()]);
        if (!headerBox || !targetBox) return Number.NEGATIVE_INFINITY;
        return targetBox.y - (headerBox.y + headerBox.height);
      }).toBeGreaterThanOrEqual(-1);
    };
    const items = [
      ["Vue d’ensemble", "/training"],
      ["Calculer", "/training#calculer"],
      ["Mémoriser", "/training#memoriser"],
      ["Déduire", "/training#deduire"],
      ["Annoncer", "/training#annoncer"],
    ] as const;

    await expect(training).toContainText("▾");
    await expect(training).toHaveAttribute("aria-controls", "training-menu");
    await expect(training).toHaveAttribute("aria-expanded", "false");
    await training.hover();
    await expect(training).toHaveAttribute("aria-expanded", "true");
    const menu = desktop.locator("#training-menu");
    for (const [label, href] of items) {
      await expect(menu.getByRole("link", { name: label, exact: true })).toHaveAttribute("href", href);
    }
    await page.mouse.move(0, 200);
    await expect(training).toHaveAttribute("aria-expanded", "false");
    await training.hover();
    await training.click(); // Pin the menu after opening it by hover.
    await page.mouse.move(0, 200);
    await expect(menu).toBeVisible();
    await play.hover();
    await expect(menu).toHaveCount(0);
    await expect(play).toHaveAttribute("aria-expanded", "true");
    await training.hover();
    await expect(play).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("Escape");
    await expect(training).toHaveAttribute("aria-expanded", "false");
    await training.click();
    await page.locator("main").click({ position: { x: 20, y: 20 } });
    await expect(menu).toHaveCount(0);

    await training.hover();
    await menu.getByRole("link", { name: "Calculer" }).click();
    await expect(page).toHaveURL(/\/training#calculer$/);
    await expectAnchorBelowHeader("calculer");
    await expect(training).toHaveAttribute("aria-current", "page");
    await expect(training).toHaveAttribute("aria-expanded", "false");
    await training.hover();
    await expect(menu.getByRole("link", { name: "Calculer" })).toHaveAttribute("aria-current", "page");
    await expect(menu.locator('[aria-current="page"]')).toHaveCount(1);
    for (const [label, id] of [["Mémoriser", "memoriser"], ["Déduire", "deduire"], ["Annoncer", "annoncer"]] as const) {
      await menu.getByRole("link", { name: label }).click();
      await expect(page).toHaveURL(new RegExp(`/training#${id}$`));
      await expectAnchorBelowHeader(id);
      await training.hover();
    }

    await page.goto("/training/conventions/bidding");
    await expect(training).toHaveAttribute("aria-current", "page");
    await training.hover();
    await expect(menu.getByRole("link", { name: "Vue d’ensemble" })).not.toHaveAttribute("aria-current", "page");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/training");
    await header.getByRole("button", { name: "Ouvrir le menu" }).click();
    const mobile = page.getByRole("navigation", { name: "Navigation mobile" });
    const group = mobile.getByRole("button", { name: "Entraînement", exact: true }).locator("..");
    for (const [label, href] of items) {
      await expect(group.getByRole("link", { name: label, exact: true })).toHaveAttribute("href", href);
    }
    await expect(group.getByRole("link", { name: "Vue d’ensemble" })).toHaveAttribute("aria-current", "page");
    await group.getByRole("link", { name: "Mémoriser" }).click();
    await expect(page).toHaveURL(/\/training#memoriser$/);
    await expectAnchorBelowHeader("memoriser");
  });

  test("@smoke desktop topbar navigation stays fixed between routes", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const labels = ["Accueil", "Jouer", "Classement", "Amis", "Historique", "Entraînement", "Règles"] as const;
    const routes = ["/", "/leaderboard", "/rules", "/solo"] as const;
    let baselineCenter: number | null = null;
    let baselinePositions: Map<string, number> | null = null;

    for (const route of routes) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      await page.evaluate(() => document.fonts.ready);
      const header = page.locator("header.coinche-global-header");
      const navigation = header.getByRole("navigation", { name: "Navigation principale" });
      await expect(navigation).toBeVisible();
      if (route === "/solo") await expect(header.getByRole("button", { name: "Menu Partie" })).toBeVisible();

      // Public smoke has no authenticated session. Materialize the three private
      // links with their production class so the full desktop geometry is still exercised.
      await navigation.evaluate((element) => {
        const rulesLink = [...element.querySelectorAll("a")].find((link) => link.textContent === "Règles");
        if (!rulesLink) throw new Error("Lien Règles introuvable");
        for (const label of ["Classement", "Amis", "Historique"]) {
          if ([...element.querySelectorAll("a")].some((link) => link.textContent === label)) continue;
          const link = document.createElement("a");
          link.className = "coinche-topnav-link";
          link.href = `#${label.toLowerCase()}`;
          link.textContent = label;
          element.insertBefore(link, rulesLink);
        }
      });

      const navigationBox = await navigation.boundingBox();
      expect(navigationBox).not.toBeNull();
      const center = navigationBox!.x + navigationBox!.width / 2;
      const positions = new Map<string, number>();
      for (const label of labels) {
        const item = label === "Jouer" || label === "Entraînement"
          ? navigation.getByRole("button", { name: label, exact: false })
          : navigation.getByRole("link", { name: label, exact: true });
        await expect(item).toHaveCount(1);
        const box = await item.boundingBox();
        expect(box, `${label} doit avoir une position mesurable sur ${route}`).not.toBeNull();
        positions.set(label, box!.x);
      }

      expect(positions.has("Accueil")).toBe(true);
      expect(positions.has("Jouer")).toBe(true);
      expect(positions.has("Entraînement")).toBe(true);
      expect(positions.has("Règles")).toBe(true);
      expect(positions.size).toBe(labels.length);
      if (!baselinePositions) {
        baselinePositions = positions;
        baselineCenter = center;
      } else {
        expect([...positions.keys()]).toEqual([...baselinePositions.keys()]);
        expect(Math.abs(center - baselineCenter!)).toBeLessThanOrEqual(1);
        for (const [label, baselineX] of baselinePositions) {
          expect(Math.abs(positions.get(label)! - baselineX), `${label} se décale sur ${route}`).toBeLessThanOrEqual(1);
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    }
  });

  test("@smoke game routes keep the global topbar and a floating game menu", async ({ page }) => {
    const header = page.locator("header.coinche-global-header");

    for (const viewport of [
      { width: 1280, height: 720 },
      { width: 1440, height: 900 },
      { width: 1920, height: 1080 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto("/solo");
      await expect(header).toBeVisible();
      await expect(header.getByRole("navigation", { name: "Navigation principale" })).toBeVisible();
      await expect(header).toHaveCount(1);
      await expect(page.locator(".coinche-page-header--hero")).toHaveCount(1);

      const table = page.locator(".coinche-game-table");
      await expect(page.getByRole("heading", { name: "Prêt à lancer une partie ?" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Commencer la partie" })).toBeVisible();
      await expect(table).toHaveCount(0);
      await expect(page.locator(".coinche-scene-hand-card")).toHaveCount(0);
      const menuButton = header.getByRole("button", { name: "Menu Partie" });
      await expect(menuButton).toContainText("Partie");
      await menuButton.click();

      const panel = page.getByRole("complementary", { name: "Menu de partie" });
      await expect(panel).toBeVisible();
      await expect(panel).toHaveCSS("position", "absolute");
      const panelWidth = (await panel.boundingBox())?.width ?? 0;
      expect(panelWidth).toBeGreaterThanOrEqual(260);
      expect(panelWidth).toBeLessThanOrEqual(320);
      await expect(panel.getByRole("switch", { name: "Scores en direct" })).toHaveCount(0);
      await expect(panel.getByRole("button", { name: "Préférences" })).toBeVisible();
      await expect(panel.getByRole("button", { name: "Règles de la prochaine partie" })).toBeVisible();
      await expect(panel.getByRole("button", { name: "Abandonner et redistribuer" })).toHaveCount(0);
      await expect(panel.getByRole("link")).toHaveCount(0);

      await page.keyboard.press("Escape");
      await expect(panel).toHaveCount(0);
      await expect(menuButton).toBeFocused();
      await startSoloGame(page);
      const widthBefore = (await table.boundingBox())?.width;
      await menuButton.click();
      await expect(panel).toBeVisible();
      await expect(panel.getByRole("switch", { name: "Scores en direct" })).toBeVisible();
      await expect(panel.getByRole("button", { name: "Abandonner et redistribuer" })).toBeVisible();
      expect((await table.boundingBox())?.width).toBe(widthBefore);
      await menuButton.click();
      await expect(panel).toHaveCount(0);
      await menuButton.click();
      await table.click({ position: { x: 10, y: 10 } });
      await expect(panel).toHaveCount(0);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/solo");
    await expect(header).toBeVisible();
    const mobileMenuButton = header.getByRole("button", { name: "Menu Partie" });
    await expect(mobileMenuButton.getByText("•••", { exact: true })).toBeVisible();
    await expect(mobileMenuButton.getByText(/Partie/)).toBeHidden();
    await mobileMenuButton.click();
    const mobilePanel = page.getByRole("complementary", { name: "Menu de partie" });
    await expect(mobilePanel).toBeVisible();
    expect((await mobilePanel.boundingBox())?.width ?? 0).toBeLessThanOrEqual(320);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.keyboard.press("Escape");
    await expect(mobilePanel).toHaveCount(0);
    await page.getByRole("button", { name: "Commencer la partie" }).click();
    await expect(page.getByRole("heading", { name: "Tournez votre téléphone" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: "Commencer la partie" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Tournez votre téléphone" })).toHaveCount(0);
  });

  test("@smoke background music persists across navigation and obeys its own settings", async ({ page }) => {
    await page.goto("/");
    const audio = page.locator("audio[data-background-music]");
    await expect(audio).toHaveCount(1);
    await expect(audio).toHaveAttribute("preload", "metadata");
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).src)).toContain("/audio/music/echoes-allan.mp3");
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).paused)).toBe(true);
    await page.getByRole("button", { name: "Contrôles audio" }).click();
    await expect(page.getByRole("button", { name: "Lire la musique" })).toBeVisible();
    await page.getByRole("button", { name: "Piste précédente" }).click();
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).src)).toContain("/audio/music/your-way-allan.mp3");
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).paused)).toBe(true);
    await page.getByRole("button", { name: "Piste suivante" }).click();
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).src)).toContain("/audio/music/echoes-allan.mp3");
    await page.getByRole("button", { name: "Lire la musique" }).click();
    await expect(page.getByRole("button", { name: "Mettre la musique en pause" })).toBeVisible();
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).paused)).toBe(false);
    await page.getByRole("button", { name: "Piste suivante" }).click();
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).src)).toContain("/audio/music/ena-allan.mp3");
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).paused)).toBe(false);
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).currentTime)).toBeGreaterThan(0);
    const positionBeforeNavigation = await audio.evaluate((element) => (element as HTMLAudioElement).currentTime);
    await audio.evaluate((element) => { (element as HTMLAudioElement & { musicMarker?: string }).musicMarker = "same-player"; });

    await page.getByRole("link", { name: "Voir les règles" }).click();
    await expect(page).toHaveURL(/\/rules$/);
    await expect(audio).toHaveCount(1);
    expect(await audio.evaluate((element) => (element as HTMLAudioElement & { musicMarker?: string }).musicMarker)).toBe("same-player");
    expect(await audio.evaluate((element) => (element as HTMLAudioElement).currentTime)).toBeGreaterThanOrEqual(positionBeforeNavigation);

    await page.getByRole("button", { name: /Jouer/ }).click();
    await page.getByRole("link", { name: "Solo", exact: true }).click();
    await expect(page).toHaveURL(/\/solo$/);
    expect(await audio.evaluate((element) => (element as HTMLAudioElement & { musicMarker?: string }).musicMarker)).toBe("same-player");
    await page.getByRole("button", { name: "Contrôles audio" }).click();
    await expect(page.getByRole("button", { name: "Mettre la musique en pause" })).toBeVisible();

    await page.getByRole("button", { name: "Menu Partie" }).click();
    await page.getByRole("complementary", { name: "Menu de partie" }).getByRole("button", { name: "Préférences" }).click();
    const dialog = page.getByRole("dialog", { name: "Préférences" });
    await dialog.getByRole("button", { name: "Son" }).click();
    await expect(dialog.getByRole("checkbox", { name: "Musique" })).toBeChecked();
    await expect(dialog.getByRole("slider", { name: "Volume musique" })).toHaveValue("15");
    await dialog.getByRole("checkbox", { name: "Musique" }).uncheck();
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).paused)).toBe(true);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Contrôles audio" }).click();
    await page.getByRole("button", { name: "Lire la musique" }).click();
    await expect(page.getByRole("button", { name: "Mettre la musique en pause" })).toBeVisible();
    await page.getByRole("button", { name: "Menu Partie" }).click();
    await page.getByRole("complementary", { name: "Menu de partie" }).getByRole("button", { name: "Préférences" }).click();
    await dialog.getByRole("button", { name: "Son" }).click();
    await expect(dialog.getByRole("checkbox", { name: "Musique" })).toBeChecked();
    await dialog.getByRole("slider", { name: "Volume musique" }).fill("40");
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).volume)).toBe(0.4);
    await expect(dialog.getByRole("checkbox", { name: "Effets sonores" })).not.toBeChecked();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Contrôles audio" }).click();
    await page.getByRole("button", { name: "Mettre la musique en pause" }).click();
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).paused)).toBe(true);
    await page.getByRole("button", { name: "Lire la musique" }).click();
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).paused)).toBe(false);
    await page.reload();
    await expect(audio).toHaveCount(1);
    await page.getByRole("button", { name: "Contrôles audio" }).click();
    await expect(page.getByRole("button", { name: "Lire la musique" })).toBeVisible();
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).paused)).toBe(true);
    await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).volume)).toBe(0.4);
  });

  test("@smoke neutral accents and responsive bidding surfaces retain contrast in both themes", async ({ page }) => {
    test.setTimeout(90_000);
    for (const viewport of [{ width: 1366, height: 768 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(viewport);
      for (const theme of ["dark", "light"] as const) {
        await page.goto("/");
        const currentTheme = await page.locator("html").getAttribute("data-theme");
        if (currentTheme !== theme) await page.getByRole("switch", { name: theme === "light" ? "Activer le thème clair" : "Activer le thème sombre" }).click();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        await expect(page.getByRole("link", { name: /Voir les règles/ })).toHaveCSS("color", theme === "dark" ? "rgb(237, 233, 223)" : "rgb(35, 44, 37)");
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
        await page.screenshot({ path: `test-results/home-${theme}-${viewport.width}.png`, fullPage: true });
        if (viewport.width < 1120) {
          await page.getByRole("button", { name: "Ouvrir le menu" }).click();
          await expect(page.getByRole("navigation", { name: "Navigation mobile" })).toBeVisible();
          await page.screenshot({ path: `test-results/navigation-${theme}-${viewport.width}.png`, fullPage: true });
          await page.keyboard.press("Escape");
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
        await page.goto("/multiplayer");
        const multiplayerHeader = page.locator(".coinche-multiplayer-header");
        const multiplayerTitle = multiplayerHeader.getByRole("heading", { level: 1, name: "Multijoueur", exact: true });
        const multiplayerSubtitle = multiplayerHeader.getByText("Jouer à quatre, avec tes amis.", { exact: true });
        await expect(multiplayerTitle).toBeVisible();
        await expect(multiplayerTitle).toHaveCSS("color", theme === "dark" ? "rgb(237, 233, 223)" : "rgb(35, 44, 37)");
        await expect(multiplayerHeader).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
        await expect(multiplayerSubtitle).toBeVisible();
        await expect(multiplayerSubtitle).toHaveCSS("color", theme === "dark" ? "rgb(171, 184, 171)" : "rgb(85, 101, 90)");
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
        await page.screenshot({ path: `test-results/multiplayer-${theme}-${viewport.width}.png`, fullPage: true });
        await page.goto("/solo");
        await startSoloGame(page);
        const bidding = page.locator(".coinche-bidding-panel");
        await expect(bidding).toBeVisible();
        await expect(bidding).toHaveCSS("background-color", theme === "dark" ? "rgb(23, 28, 25)" : "rgb(244, 242, 235)");
        await expect(bidding.getByRole("button", { name: "Annoncer" })).toHaveCSS("background-color", theme === "dark" ? "rgb(165, 180, 155)" : "rgb(69, 99, 77)");
        await expect(bidding.getByRole("button", { name: "Passer" })).toHaveCSS("color", theme === "dark" ? "rgb(237, 233, 223)" : "rgb(35, 44, 37)");
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
        await page.screenshot({ path: `test-results/theme-${theme}-${viewport.width}.png`, fullPage: true });
      }
    }
  });

  test("@smoke login separates sign-in and signup fields", async ({ page }) => {
    await page.goto("/login?next=%2Fmultiplayer");
    await expect(page.getByRole("heading", { name: "Connexion" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Continuer avec Google" })).toBeVisible();
    await expect(page.getByLabel("Pseudo", { exact: true })).toHaveCount(0);
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Mot de passe", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Créer un compte", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Créer un compte" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Continuer avec Google" })).toBeVisible();
    await expect(page.getByLabel("Pseudo", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Confirmer le mot de passe")).toBeVisible();
    await page.getByRole("button", { name: "Se connecter", exact: true }).click();
    await expect(page.getByLabel("Pseudo", { exact: true })).toHaveCount(0);
    await page.goto("/profile");
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
      await expect(page.getByRole("heading", { name: "Non connecté" })).toBeVisible();
      await expect(page.getByRole("main").getByRole("link", { name: "Se connecter" })).toHaveAttribute("href", "/login?next=%2Fprofile");
    }
    await page.goto("/leaderboard");
    await expect(page.getByRole("heading", { name: "Classement", exact: true })).toBeVisible();
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
      await expect(page.getByText("Connecte-toi pour consulter les joueurs classés.")).toBeVisible();
      await expect(page.getByRole("main").getByRole("link", { name: "Se connecter" })).toHaveAttribute("href", "/login?next=%2Fleaderboard");
    }
    await page.goto("/multiplayer");
    await expect(page.getByText("Nom affiché", { exact: true })).toHaveCount(0);
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
      await expect(page.getByRole("main").getByRole("link", { name: "Se connecter" })).toHaveAttribute("href", "/login?next=%2Fmultiplayer");
    }
  });

  test("@smoke rules reference stays readable in both themes and responsive widths", async ({ page }) => {
    const monitor = monitorBrowserErrors(page);
    await page.goto("/rules");
    await expect(page.getByRole("heading", { name: "Règles et conventions" })).toBeVisible();
    await expect(page.getByRole("tablist", { name: "Navigation des règles" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Contrée KFFR", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Variantes disponibles" })).toHaveCount(0);

    for (const viewport of [{ width: 1366, height: 768 }, { width: 844, height: 390 }, { width: 375, height: 667 }]) {
      await page.setViewportSize(viewport);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      await expect(page.getByRole("tablist", { name: "Navigation des règles" })).toBeVisible();
    }

    await page.getByRole("tab", { name: "Variantes", exact: true }).click();
    await expect(page).toHaveURL(/#variantes-disponibles$/);
    await expect(page.getByRole("heading", { name: "Variantes disponibles" })).toBeInViewport();
    await expect(page.getByRole("tablist", { name: "Navigation des règles" })).toBeInViewport();
    await page.getByRole("switch", { name: "Activer le thème clair" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.locator(".coinche-app-page")).toHaveCSS("background-color", "rgb(244, 242, 235)");
    await expect(page.locator("section[aria-labelledby=variante-contrats]")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(page.locator("section[aria-labelledby=variante-contrats]")).toHaveCSS("border-bottom-color", "rgb(198, 207, 195)");
    monitor.assertClean();
  });

  test("home, login, solo, settings, multiplayer and friends render without browser errors", async ({ page }) => {
    const monitor = monitorBrowserErrors(page);

    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Jouer", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Se connecter", exact: true })).toHaveAttribute("href", "/login");
    await expect(page.getByRole("link", { name: "Jouer en solo" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Multijoueur" })).toHaveAttribute("href", "/multiplayer");
    await expect(page.getByText(/^Connecté :/)).toHaveCount(0);
    await expect(page.getByText("Joue une vraie partie de Contrée, seul ou avec tes proches.")).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Points forts" })).toHaveCount(0);

    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Connexion" })).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Mot de passe")).toHaveAttribute("type", "password");

    await page.goto("/solo");
    await expect(page.getByRole("button", { name: "Menu Partie" })).toBeVisible();
    await page.getByRole("button", { name: "Menu Partie" }).click();
    await page.getByRole("complementary", { name: "Menu de partie" }).getByRole("button", { name: "Préférences" }).click();
    await expect(page.getByRole("dialog", { name: "Préférences" })).toBeVisible();
    await expect(page.getByLabel("Vitesse de jeu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Préférences" })).toBeHidden();

    await page.getByRole("button", { name: "Menu Partie" }).click();
    await page.getByRole("button", { name: "Règles de la prochaine partie" }).click();
    const rulesDialog = page.getByRole("dialog", { name: "Règles de la prochaine partie" });
    await rulesDialog.getByRole("combobox", { name: "Score cible" }).selectOption("1500");
    await rulesDialog.getByRole("button", { name: /Contrats/i }).click();
    const contracts = rulesDialog.locator('section[aria-labelledby="rules-contracts"]');
    await contracts.getByRole("checkbox", { name: /^Sans Atout/ }).check();
    await contracts.getByRole("checkbox", { name: /^Tout Atout/ }).check();
    await contracts.getByRole("checkbox", { name: /^Générale/ }).check();
    await rulesDialog.getByRole("button", { name: "Enregistrer les règles" }).click();
    await expect(rulesDialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Commencer la partie" })).toBeVisible();
    await expect(page.locator(".coinche-game-table")).toHaveCount(0);
    await startSoloGame(page);
    await expect(page.getByRole("main")).toHaveAccessibleName("Partie Solo, objectif 1500 points");
    await page.getByRole("button", { name: "Menu Partie" }).click();
    await page.getByRole("button", { name: "Règles de la prochaine partie" }).click();
    const activeRulesDialog = page.getByRole("dialog", { name: "Règles de la prochaine partie" });
    await activeRulesDialog.getByRole("combobox", { name: "Score cible" }).selectOption("2000");
    await activeRulesDialog.getByRole("button", { name: "Appliquer et nouvelle partie" }).click();
    await expect(page.getByRole("main")).toHaveAccessibleName("Partie Solo, objectif 2000 points");
    await page.getByRole("button", { name: "Menu Partie" }).click();
    await page.getByRole("button", { name: "Abandonner et redistribuer" }).click();
    const abandonDialog = page.getByRole("dialog", { name: "Abandonner la partie ?" });
    await expect(abandonDialog).toBeVisible();
    await abandonDialog.getByRole("button", { name: "Abandonner et redistribuer" }).click();
    await expect(abandonDialog).toBeHidden();
    await expect(page.locator(".coinche-scene-hand-card")).toHaveCount(8);

    await page.goto("/multiplayer");
    await expect(page.getByRole("heading", { name: "Multijoueur" })).toBeVisible();
    await expect(page.getByText(/Connecte-toi|Supabase est indisponible|Créer une table/)).toBeVisible();

    await page.goto("/friends");
    await expect(page.getByRole("heading", { name: /Non connecté|Service indisponible/ })).toBeVisible();
    monitor.assertClean();
  });

  test("@smoke rules editor keeps custom target score editing fluid", async ({ page }) => {
    await page.goto("/solo");
    await page.getByRole("button", { name: "Menu Partie" }).click();
    await page.getByRole("button", { name: "Règles de la prochaine partie" }).click();

    const dialog = page.getByRole("dialog", { name: "Règles de la prochaine partie" });
    const dialogSurface = dialog.locator(".coinche-dialog");
    const initialSize = await dialogSurface.boundingBox();
    for (const section of ["Contrats", "Annonces", "Belote", "Jeu", "Réussite du contrat", "Score", "Avancé", "Partie"]) {
      const tab = dialog.getByRole("button", { name: section, exact: true });
      await tab.click();
      await expect(tab).toHaveAttribute("aria-current", "page");
      await expect(dialog.getByRole("region", { name: section, exact: true })).toBeVisible();
      const size = (await dialogSurface.boundingBox())!;
      expect(size.width).toBe(initialSize!.width);
      expect(size.height).toBeLessThanOrEqual(page.viewportSize()!.height);
      if (section === "Contrats") expect(size.height).toBeGreaterThan(initialSize!.height);
      if (section === "Partie") expect(size.height).toBe(initialSize!.height);
      await expect(dialog.getByRole("button", { name: "Enregistrer les règles" })).toBeInViewport();
    }
    const targetScore = dialog.getByRole("spinbutton", { name: "Score cible personnalisé" });

    await targetScore.click();
    await page.keyboard.press("Control+A");
    await page.keyboard.press("Backspace");
    await expect(targetScore).toHaveValue("");
    await targetScore.fill("2000");
    await page.keyboard.press("Enter");
    await expect(targetScore).toHaveValue("2000");

    await targetScore.fill("1500");
    await page.keyboard.press("ArrowUp");
    await expect(targetScore).toHaveValue("2000");
    await page.keyboard.press("ArrowDown");
    await expect(targetScore).toHaveValue("1500");

    await dialog.getByRole("button", { name: "Jeu", exact: true }).click();
    await expect(dialog.getByRole("region", { name: "Jeu", exact: true })).toBeVisible();
    await expect(dialog.getByText("Jeu de la carte", { exact: true })).toHaveCount(0);
    await dialog.getByRole("button", { name: "Score", exact: true }).click();
    await expect(dialog.getByRole("combobox", { name: "Mode de score" })).toHaveValue("ffb");
    await expect(dialog.getByRole("option", { name: "Officiel" })).toHaveJSProperty("selected", true);
    await expect(dialog.getByText("Règles partagées", { exact: true })).toHaveCount(0);
    await expect(dialog.getByText("Préférences perso inchangées", { exact: true })).toHaveCount(0);
    await expect(dialog.getByText(/Différences avec Contrée KFFR/)).toHaveCount(0);
  });

  test("@smoke multiplayer preferences reuse the stable settings experience", async ({ page }) => {
    await page.goto("/multiplayer");
    const opener = page.getByRole("button", { name: "Préférences", exact: true });
    await opener.click();

    const dialog = page.getByRole("dialog", { name: "Préférences" });
    const surface = dialog.locator(".coinche-dialog");
    await expect(dialog.locator(".club-preferences-panel")).toBeVisible();
    await expect(dialog.locator(".club-preferences-panel")).toHaveCSS("background-color", "rgb(23, 28, 25)");
    await expect(dialog.getByRole("button", { name: "Jeu", exact: true })).toHaveCSS("background-color", "rgb(41, 54, 45)");
    await expect(dialog.getByRole("searchbox", { name: "Rechercher une préférence" })).toHaveCSS("background-color", "rgb(23, 28, 25)");
    await expect(dialog.getByRole("region", { name: "Jeu", exact: true }).getByText("Rapide", { exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Appliquer à la table" })).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "Réinitialiser mes préférences" })).toBeVisible();
    const initialSize = await surface.evaluate((element) => ({ height: element.clientHeight, width: element.clientWidth }));
    for (const section of ["Aides", "Cartes", "Affichage", "Son", "Accessibilité", "Jeu"]) {
      await dialog.getByRole("button", { name: section, exact: true }).click();
      await expect.poll(() => surface.evaluate((element) => ({ height: element.clientHeight, width: element.clientWidth }))).toEqual(initialSize);
    }

    const search = dialog.getByRole("searchbox", { name: "Rechercher une préférence" });
    await search.fill("accessibilite");
    await expect(dialog.getByRole("region", { name: "Accessibilité" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Jeu", exact: true })).toHaveCount(0);
    await search.fill("introuvable");
    await expect(dialog.getByRole("status")).toContainText("Aucune préférence");
    await search.clear();

    await dialog.getByRole("button", { name: "Cartes", exact: true }).click();
    const cardSize = dialog.getByLabel("Taille des cartes");
    await cardSize.selectOption("large");
    const reset = dialog.getByRole("button", { name: "Réinitialiser mes préférences" });
    await reset.click();
    await dialog.getByRole("button", { name: "Annuler", exact: true }).click();
    await expect(reset).toBeFocused();
    await expect(cardSize).toHaveValue("large");
    await reset.click();
    const confirm = dialog.getByRole("button", { name: "Confirmer", exact: true });
    await expect(confirm).toBeFocused();
    await confirm.click();
    await expect(cardSize).toHaveValue("medium");
    await expect(dialog.getByText("♣ → ♥ → ♠ → ♦")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();

    await page.setViewportSize({ width: 844, height: 390 });
    await opener.click();
    await expect(dialog.locator(".club-preferences-panel")).toBeVisible();
    const mobileSize = await surface.evaluate((element) => ({ height: element.clientHeight, width: element.clientWidth }));
    for (const section of ["Cartes", "Affichage", "Accessibilité", "Jeu"]) {
      await dialog.getByRole("button", { name: section, exact: true }).click();
      await expect.poll(() => surface.evaluate((element) => ({ height: element.clientHeight, width: element.clientWidth }))).toEqual(mobileSize);
    }
    await expect(dialog.locator(".club-preferences-content")).toHaveCSS("overflow-y", "auto");
    await expect(dialog.getByRole("button", { name: "Réinitialiser mes préférences" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await dialog.getByRole("button", { name: "Fermer les préférences" }).click();
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();

    await opener.click();
    await dialog.click({ position: { x: 1, y: 1 } });
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test("@smoke global light theme is immediate, persistent and responsive", async ({ page }) => {
    await page.goto("/multiplayer");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const navigationToggle = page.getByRole("switch", { name: "Activer le thème clair" });
    await expect(navigationToggle).toBeVisible();
    await navigationToggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.getByRole("button", { name: "Préférences", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Préférences" });
    await dialog.getByRole("button", { name: "Affichage", exact: true }).click();
    await expect(dialog.getByText("Apparence", { exact: true })).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "Clair", exact: true })).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "Sombre", exact: true })).toHaveCount(0);
    await expect(dialog.locator(".club-preferences-panel")).toHaveCSS("background-color", "rgb(244, 242, 235)");
    await expect(dialog.locator(".coinche-dialog-header")).toHaveCSS("background-color", "rgb(244, 242, 235)");
    await expect(dialog.getByRole("button", { name: "Affichage", exact: true })).toHaveCSS("background-color", "rgb(222, 229, 218)");
    await dialog.getByRole("button", { name: "Fermer les préférences" }).click();

    for (const path of ["/", "/rules", "/solo", "/multiplayer"]) {
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
      await expect(page.locator("body")).toHaveCSS("background-color", "rgb(244, 242, 235)");
    }
    await page.goto("/solo");
    await expect(page.getByRole("switch", { name: "Activer le thème sombre" })).toBeVisible();
    await startSoloGame(page);
    await expect(page.locator(".coinche-game-table")).toBeVisible();
    await expect(page.locator(".coinche-game-table")).toHaveCSS("background-color", "rgb(36, 70, 54)");
    await page.getByRole("button", { name: "Menu Partie" }).click();
    await page.getByRole("button", { name: "Règles de la prochaine partie" }).click();
    const rulesDialog = page.getByRole("dialog", { name: "Règles de la prochaine partie" });
    await expect(rulesDialog.locator(".coinche-rules-configurator")).toHaveCSS("background-color", "rgb(244, 242, 235)");
    await expect(rulesDialog.getByRole("spinbutton", { name: "Score cible personnalisé" })).toHaveCSS("color", "rgb(35, 44, 37)");
    await page.keyboard.press("Escape");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto("/");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

    await page.goto("/multiplayer");
    await page.getByRole("switch", { name: "Activer le thème sombre" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });

  test("@smoke KFFR branding is theme-aware, compact and responsive", async ({ page }) => {
    await page.goto("/");
    const header = page.locator("header.coinche-global-header");
    const compactLogo = header.locator(".coinche-brand-logo--compact");
    await expect(header).toHaveCSS("height", "56px");
    await expect(compactLogo).toBeVisible();
    await expect(compactLogo.locator("svg rect")).toHaveCount(2);
    await expect(compactLogo).toHaveCSS("color", "rgb(237, 233, 223)");
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute("sizes", "48x48");
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("sizes", "180x180");
    await page.getByRole("switch", { name: "Activer le thème clair" }).click();
    await expect(compactLogo).toHaveCSS("color", "rgb(35, 44, 37)");
    for (const viewport of [{width:1920,height:1080},{width:1440,height:900},{width:1280,height:720},{width:390,height:844},{width:375,height:667},{width:844,height:390}]) {
      await page.setViewportSize(viewport);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      await expect(compactLogo).toBeVisible();
      await expect(compactLogo.locator("svg rect")).toHaveCount(2);
    }

    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto("/solo");
    await expect(page.locator("header.coinche-global-header")).toHaveCSS("height", "56px");
    await expect(page.locator("header.coinche-global-header .coinche-brand-logo--compact")).toBeVisible();
  });

  for (const viewport of [
    { name: "wide desktop", width: 1920, height: 1080 },
    { name: "desktop 1440", width: 1440, height: 900 },
    { name: "desktop 1280", width: 1280, height: 720 },
    { name: "mobile 390", width: 390, height: 844 },
    { name: "mobile portrait", width: 375, height: 667 },
    { name: "mobile landscape", width: 844, height: 390 },
    { name: "desktop", width: 1366, height: 768 },
  ]) {
    test(`critical pages have no horizontal overflow at ${viewport.name}`, async ({ page }) => {
      const monitor = monitorBrowserErrors(page);
      await page.setViewportSize(viewport);
      for (const path of ["/", "/login", "/solo", "/multiplayer", "/friends", "/history", "/profile", "/leaderboard", "/rules"]) {
        await page.goto(path);
        await expect.poll(async () => page.evaluate(() => document.readyState)).toMatch(/interactive|complete/);
        if (path === "/leaderboard") await expect(page.getByRole("heading", { name: "Classement", exact: true })).toBeVisible();
        const overflow = await page.evaluate(() => Math.max(document.body.scrollWidth, document.documentElement.scrollWidth) - window.innerWidth);
        expect(overflow, `${path} horizontal overflow`).toBeLessThanOrEqual(1);
      }
      monitor.assertClean();
    });
  }
});
