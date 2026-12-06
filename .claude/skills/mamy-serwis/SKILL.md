---
name: mamy-serwis
description: Use for ANY work in the Mamy-Serwis (ServiceDesk 2.0) repository: writing or changing Next.js code, UI, Supabase migrations, tests, or finishing a stage (P0.x, U1-U4). Holds the project's mandatory rules: read Next.js docs before coding, Polish UI, migration flow, test order, and the IMPLEMENTATION_LOG.md entry after every stage.
---

# Mamy-Serwis: zasady projektu

Te zasady obowiązują w każdej sesji i dla każdego agenta w tym repozytorium.

## 1. Przed kodem: przeczytaj dokumentację Next.js

Ten projekt używa Next.js 16.5.0, który ma zmiany łamiące zgodność względem wiedzy z treningu
(API, konwencje, struktura plików). Zanim napiszesz lub zmienisz kod Next.js (trasy, layouty,
akcje serwera, cache, middleware/proxy, metadane):

1. Znajdź i przeczytaj właściwy przewodnik w `node_modules/next/dist/docs/`.
2. Zwróć uwagę na ostrzeżenia o wycofaniu (deprecation).
3. Dopiero potem pisz kod.

Nie zgaduj z pamięci. Ta zasada wynika z `AGENTS.md` (blok dodawany przez `next dev`).

## 2. Po każdym etapie: uproszczenie kodu i wpis w `IMPLEMENTATION_LOG.md`

Gdy etap zmienił kod (nie dotyczy samej dokumentacji), najpierw uruchom skill `simplify`
na zmianach etapu: szuka powtórzeń, zbędnej złożoności i zbędnych zapytań, i od razu to poprawia.
Potem ponów testy z punktu 5, bo uproszczenie też zmienia kod. W wpisie podaj, co `simplify` zmienił
(albo „bez zmian”).

Dopiero po tym, po zakończeniu każdego etapu (P0.x, U1–U4, logo, poprawka, migracja chmury), dopisz na końcu
`IMPLEMENTATION_LOG.md` wpis w istniejącym formacie, po polsku:

```
## RRRR-MM-DD: <etap i krótki tytuł>

- **Zakres:** co zrobiono.
- **Zmienione pliki:** lista.
- **Testy aplikacji:** które uruchomiono i wynik (PASS/FAIL), a czego nie uruchomiono: NOT RUN.
- **Problemy:** napotkane trudności (jeśli były).
- **Pozostałe zadania:** co zostaje.
```

Zasady wpisu:

- Pisz tylko to, co faktycznie sprawdzono. Czego nie uruchomiono, oznacz `NOT RUN`.
- Nie ogłaszaj etapu jako zakończonego bez wpisu. Wpis jest częścią „gotowe”.
- Dziennik jest po polsku, tak jak reszta dokumentacji.

## 3. Interfejs i język

- Cały interfejs użytkownika jest po polsku. Strefa czasowa: Europe/Warsaw.
- Przy zmianach wyglądu (przebudowa UX U1–U4, logo, nowe ekrany) użyj skilla
  `frontend-design:frontend-design`. Zatwierdzony kierunek: wariant A, bez zakładek, prosto.
  Specyfikacje: `docs/superpowers/specs/`, plany: `docs/superpowers/plans/`.
- Komunikaty, puste stany i przyciski: krótko, prostymi słowami.

## 4. Baza danych (Supabase)

- Przy dowolnej pracy z Supabase (migracje, RLS, auth, zapytania) użyj skilla `supabase`
  i `supabase-postgres-best-practices` (zainstalowane w `.claude/skills/`).
- Kolejność: migracja w `supabase/migrations/` → lokalny Supabase → `npm run test:db`
  → dopiero potem chmura (`scripts/cloud-db-push.sh`, wcześniej `scripts/cloud-backup.sh`).
- Każda tabela w wystawionym schemacie ma włączone RLS.
- Nigdy nie umieszczaj klucza `service_role` w kodzie przeglądarki ani w zmiennych `NEXT_PUBLIC_`.
- Historia zleceń i wystawione dokumenty nie mogą się zmieniać po fakcie.

## 5. Kolejność weryfikacji przed „gotowe”

```
npm run typecheck
npm run lint
npm run format:check
npm test
npm run test:integration
npm run e2e
```

Podaj faktyczny wynik. Jeśli czegoś nie dało się uruchomić, napisz to wprost (NOT RUN).
