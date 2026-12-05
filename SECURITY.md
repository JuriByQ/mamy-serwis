# Bezpieczeństwo

Stan po P0.3. Opisuje to, co istnieje.

## Dostęp

| Warstwa | Zabezpieczenie |
|---|---|
| `src/proxy.ts` | każde żądanie poza `/logowanie` i plikami statycznymi wymaga użytkownika potwierdzonego przez serwer Auth (`getUser`) z rolą admina |
| `src/app/(app)/layout.tsx` | ponowna kontrola `requireAdmin()` |
| Akcja logowania | konto bez roli admina jest od razu wylogowywane |
| Rola | wyłącznie `app_metadata.role = "admin"`; `user_metadata` jest ignorowane |
| Rejestracja | wyłączona w `supabase/config.toml` (lokalnie), logowanie anonimowe wyłączone |
| Hasła | minimum 12 znaków (lokalna konfiguracja) |

Każdy przyszły odczyt danych i akcja serwerowa muszą same wołać `requireAdmin()`. Właściwą barierą dla danych będzie RLS (P0.4).

## Sekrety

- `.env*` (poza `.env.example`) i `tests/fixtures/*.local.json` są ignorowane przez git.
- Klucz serwisowy czyta tylko `scripts/local-test-users.mjs`, z `supabase status`, i odmawia pracy z adresem innym niż lokalny. Nie ma go w `src/`.
- Repozytorium GitHub jest **publiczne** (decyzja właściciela z 2026-12-05). Nigdy nie wolno do niego trafić sekretom ani danym klientów, także w testach i zrzutach ekranu.

## Jeszcze niezrobione

- Chmura: wyłączenie rejestracji, polityka haseł i konto administratora w projekcie `mamy-serwis` (przy P0.2).
- RLS, uprawnienia do tabel i funkcji, audyt (P0.4 i dalej).
- MFA: do rozważenia przed produkcją.
- Lokalny Supabase nasłuchuje na wszystkich interfejsach i używa domyślnych kluczy deweloperskich; nie trzymać w nim prawdziwych danych.
