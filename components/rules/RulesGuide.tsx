"use client";

import Link from "next/link";
import { useEffect, useState, type KeyboardEvent, type MouseEvent } from "react";
import { AppPage } from "@/components/ui/AppShell";
import { cardValues, defaultRules, kffrSections, variantSections } from "@/lib/rules/rulesContent";
import { biddingConventions } from "@/lib/training/conventions";
import styles from "./RulesGuide.module.css";

const contractExamples = [
  { score: "82 – 80", result: "Réussi" },
  { score: "81 – 81", result: "Chuté" },
  { score: "80 – 82", result: "Chuté" },
] as const;

const conventionAnchors = [
  "ouverture", "message80", "quatre-atouts", "reponse", "competitif", "coinche", "surcoinche", "lecture", "reglement",
] as const;

const tabs = [
  {
    id: "contree-kffr", label: "Contrée KFFR", title: "Contrée KFFR",
    description: `Règlement par défaut · 4 joueurs · ${defaultRules.targetScore.toLocaleString("fr-FR")} points · Score officiel FFB.`,
    sections: kffrSections,
  },
  {
    id: "variantes-disponibles", label: "Variantes", title: "Variantes disponibles",
    description: "Contrée KFFR est le seul preset fixe. Le mode Personnalisée adapte ses contrats, annonces, obligations de jeu, conditions de réussite et scores. Sans Atout, Tout Atout et Générale sont des options, pas des presets distincts.",
    sections: variantSections,
  },
  {
    id: "conventions", label: "Conventions d’annonces", title: "Conventions d’annonces",
    description: "Ces conventions décrivent la doctrine utilisée par KFFR Contrée. Elles ne constituent pas une vérité universelle sur la Contrée.",
    sections: biddingConventions.map((section, index) => ({ ...section, id: conventionAnchors[index], convention: true as const })),
  },
] as const;

const [classic, , conventions] = tabs;

function normalizeSearch(value: string) {
  return value.toLocaleLowerCase("fr").normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/’/g, "'");
}

type ConventionSection = (typeof conventions.sections)[number];
type GuideSection = (typeof tabs)[number]["sections"][number];

const cardOrderText = Object.entries(cardValues).flatMap(([suit, cards]) => [
  suit === "trump" ? "À l’atout" : "Hors atout",
  ...cards.map(([rank, points]) => `${rank} ${points}`),
]);

const practiceLinks: Record<string, { href: string; label: string; primary?: boolean }> = {
  lecture: { href: "/training/puzzle/bid-reading?level=1", label: "S’entraîner à lire les enchères" },
  reglement: { href: "/training/puzzle/bidding?level=1", label: "Jouer le niveau 1", primary: true },
};

const supplementaryText: Record<string, readonly (string | number)[]> = {
  encheres: [...defaultRules.bids, "Capot"],
  "ordre-valeur": cardOrderText,
  reussite: contractExamples.flatMap(({ score, result }) => [score, result]),
  ...Object.fromEntries(Object.entries(practiceLinks).map(([id, link]) => [id, [link.label]])),
};

const searchIndex = new Map(tabs.flatMap(tab => tab.sections.map(section => [
  section.id,
  normalizeSearch([
    section.title,
    ...("points" in section ? section.points ?? [] : []),
    ...(section.paragraphs ?? []).map(paragraph => typeof paragraph === "string" ? paragraph : paragraph.text),
    ...(supplementaryText[section.id] ?? []),
  ].join(" ")),
] as const)));

function matchTab(anchor: string, fromTraining: boolean) {
  return tabs.find(tab => tab.id === anchor || tab.sections.some(section => section.id === anchor))
    ?? (fromTraining ? conventions : classic);
}

function CardOrder({ title, cards }: { title: string; cards: readonly (readonly [string, number])[] }) {
  return <div>
    <h4>{title}</h4>
    <table aria-label={title}>
      <thead><tr><th scope="col">Carte</th><th scope="col">Points</th></tr></thead>
      <tbody>{cards.map(([rank, points]) => <tr key={rank}><th scope="row">{rank}</th><td>{points}</td></tr>)}</tbody>
    </table>
  </div>;
}

function ConventionBody({ section }: { section: ConventionSection }) {
  const blocks = section.paragraphs;
  return blocks.map((block, index) => {
    if (block.kind === "h3") return <h4 key={block.text}>{block.text}</h4>;
    if (block.kind === "li") {
      if (blocks[index - 1]?.kind === "li") return null;
      const end = blocks.findIndex((entry, next) => next > index && entry.kind !== "li");
      const items = blocks.slice(index, end === -1 ? undefined : end);
      return <ul key={block.text}>{items.map(item => <li key={item.text}>{item.text}</li>)}</ul>;
    }
    const example = block.text.startsWith("Exemple :");
    return <p className={example ? styles.example : undefined} key={block.text}>{block.text}</p>;
  });
}

function RuleArticle({ section, hidden }: { section: GuideSection; hidden: boolean }) {
  const practice = practiceLinks[section.id];
  return <section aria-labelledby={section.id} className={styles.article} hidden={hidden}>
    <h3 id={section.id} tabIndex={-1}>{section.title}</h3>
    {"convention" in section
      ? <ConventionBody section={section} />
      : <>
        {section.paragraphs?.map(paragraph => typeof paragraph === "string" && <p key={paragraph}>
          {section.id === "ordre-valeur" ? paragraph.replace("Les badges ci-dessous", "Les cartes ci-dessous") : paragraph}
        </p>)}
        {"points" in section && section.points
          ? <ul>{section.points.map(point => <li key={point}>{point}</li>)}</ul> : null}
      </>}
    {section.id === "encheres" && <ul aria-label="Échelle des enchères" className={styles.bids}>
      {defaultRules.bids.map(bid => <li key={bid}>{bid}</li>)}<li>Capot</li>
    </ul>}
    {section.id === "ordre-valeur" && <div className={styles.values}>
      <CardOrder cards={cardValues.trump} title="À l’atout" />
      <CardOrder cards={cardValues.plain} title="Hors atout" />
    </div>}
    {section.id === "reussite" && <ul aria-label="Exemples pour un contrat à 80" className={styles.results}>
      {contractExamples.map(({ score, result }) => <li key={score}>
        <small>Contrat 80 · Preneurs / défense</small>
        <strong>{score}</strong>
        <span className={result === "Réussi" ? styles.win : styles.loss}>{result}</span>
      </li>)}
    </ul>}
    {practice && <Link className={`${styles.button} ${styles.practice}${practice.primary ? ` ${styles.primary}` : ""}`} href={practice.href}>{practice.label}</Link>}
  </section>;
}

type Destination = { anchor: string; scroll: boolean; focus?: boolean };

export function RulesGuide({ fromTraining = false }: { fromTraining?: boolean }) {
  const [destination, setDestination] = useState<Destination>({ anchor: "", scroll: false });
  const [query, setQuery] = useState("");
  const activeTab = matchTab(destination.anchor, fromTraining);
  const search = normalizeSearch(query.trim());
  const matches = activeTab.sections.filter(section => !search || searchIndex.get(section.id)?.includes(search));
  const resultIds = new Set(matches.map(section => section.id));

  useEffect(() => {
    const readHash = () => {
      setQuery("");
      setDestination({ anchor: window.location.hash.slice(1), scroll: true });
    };
    readHash();
    window.addEventListener("hashchange", readHash);
    return () => window.removeEventListener("hashchange", readHash);
  }, []);

  useEffect(() => {
    if (!destination.scroll || !destination.anchor) return;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(destination.anchor);
      if (destination.focus) target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [destination]);

  function openAnchor(anchor: string, scroll: boolean) {
    if (matchTab(anchor, fromTraining) !== activeTab || !scroll) setQuery("");
    if (window.location.hash !== `#${anchor}`) window.history.pushState(null, "", `#${anchor}`);
    setDestination({ anchor, scroll, focus: scroll });
  }

  function jump(event: MouseEvent<HTMLAnchorElement>, anchor: string, clearSearch = false) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (clearSearch) setQuery("");
    openAnchor(anchor, true);
  }

  function navigateTabs(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = tabs.length - 1;
    let target: number;
    switch (event.key) {
      case "ArrowLeft": target = index === 0 ? last : index - 1; break;
      case "ArrowRight": target = index === last ? 0 : index + 1; break;
      case "Home": target = 0; break;
      case "End": target = last; break;
      default: return;
    }
    event.preventDefault();
    openAnchor(tabs[target].id, false);
    document.getElementById(`rules-tab-${tabs[target].id}`)?.focus();
  }

  return <AppPage width="wide" className={styles.shell}>
    <div className={styles.guide}>
      {fromTraining && <Link href="/training" className={styles.textLink}>← Retour à l’entraînement</Link>}
      <header className={styles.header} id="rules-guide-top" tabIndex={-1}>
        <div>
          <h1>Règles et conventions</h1>
          <p>Le règlement de référence et les conventions d’annonces de KFFR Contrée.</p>
        </div>
        <a className={styles.button} href="#ordre-valeur" onClick={event => jump(event, "ordre-valeur", true)}>Valeur des cartes</a>
      </header>

      <div aria-label="Navigation des règles" className={styles.tabs} role="tablist">
        {tabs.map((tab, index) => <button
          aria-controls={`rules-panel-${tab.id}`} aria-selected={tab === activeTab}
          id={`rules-tab-${tab.id}`} key={tab.id} onClick={() => openAnchor(tab.id, false)}
          onKeyDown={event => navigateTabs(event, index)} role="tab" tabIndex={tab === activeTab ? 0 : -1} type="button"
        >{tab.label}</button>)}
      </div>

      <div className={styles.layout}>
        <aside className={styles.sidebar}>
          <label htmlFor="rules-search">Rechercher dans les règles</label>
          <input autoComplete="off" id="rules-search" onChange={event => setQuery(event.target.value)} placeholder="Ex. surcouper, capot…" type="search" value={query} />
          <p className={styles.tocTitle}>Sommaire</p>
          <nav aria-label="Sommaire" className={styles.toc}>
            {matches.map(section => <a
              aria-current={destination.anchor === section.id ? "location" : undefined}
              href={`#${section.id}`} key={section.id} onClick={event => jump(event, section.id)}
            >{section.title}</a>)}
          </nav>
          <div className={styles.sidebarFooter}><Link className={styles.textLink} href="/training">Entraînement →</Link></div>
        </aside>

        <div className={styles.content}>
          {tabs.map(tab => <div aria-labelledby={`rules-tab-${tab.id}`} hidden={tab !== activeTab} id={`rules-panel-${tab.id}`} key={tab.id} role="tabpanel" tabIndex={0}>
            <header className={styles.intro}>
              <h2 id={tab.id} tabIndex={-1}>{tab.title}</h2>
              <p>{tab.description}</p>
              {tab === conventions && <p className={styles.version}>Advanced Rules V4.1 · Axe annonces version 1</p>}
            </header>
            <p className={styles.status} role="status">{search && tab === activeTab
              ? (matches.length ? (matches.length === 1 ? "1 section trouvée dans cette rubrique." : `${matches.length} sections trouvées dans cette rubrique.`)
                : "Aucun résultat dans cette rubrique. Essaie un autre terme ou une autre rubrique.")
              : ""}</p>
            {tab.sections.map(section => <RuleArticle
              hidden={tab === activeTab && !resultIds.has(section.id)} key={section.id} section={section}
            />)}
          </div>)}
          <footer className={styles.footer}>
            <span>KFFR Contrée</span>
            <button className={styles.textLink} type="button" onClick={() => {
              const heading = document.getElementById("rules-guide-top");
              heading?.focus({ preventScroll: true });
              heading?.scrollIntoView({ block: "start" });
            }}>Retour en haut ↑</button>
          </footer>
        </div>
      </div>
    </div>
  </AppPage>;
}
