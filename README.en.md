# Picture House

[![CI](https://github.com/Daniel-Ceriana/Cine/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Daniel-Ceriana/Cine/actions/workflows/ci.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

*[Leer en español](README.md): the full version, with setup instructions. The app, the code and the docs are in Spanish.*

A movie theater ticketing system: listings, real-time seat selection, tickets and concessions, points and store credit, ticket
scanning at the door, and an admin panel with reports and charts. Built with **Angular 22**, **NestJS 12** and **PostgreSQL**.

### ▶ [Try the demo](https://picture-house-cine.vercel.app)

No sign-up needed: the login page (**Login**) has one-click buttons to enter as a customer (*Cliente*), an employee (*Empleado*) or an
administrator (*Admin*). Feel free to change anything, because the data resets itself. The free server goes to sleep, so the first load
can take up to a minute. The API has [interactive docs](https://cine-qm2s.onrender.com/api/docs) (Swagger).

**Buying without an account, from the listings to the QR code**

![A full purchase: movie, seats, snacks, details and the ticket with its QR code](docs/capturas/compra.gif)

**Live seat map:** seats held by one person (left) show as taken on the other person's phone, and free up if the purchase is canceled

![Two screens showing the same map: seats held on one change on the other](docs/capturas/mapa-en-vivo.gif)

## Technical decisions

- **Two people can't buy the same seat.** A unique index in the database guarantees it, not just the code: if both requests arrive at
  once, one wins and the other person is told.
- **The server calculates prices.** If something changes before payment, the app shows the new total and asks for confirmation.
- **Server-Sent Events for the live map.** Data only flows one way, so WebSocket wasn't needed.
- **Two-part sessions.** A short-lived token in memory and a long-lived one in a cookie that JavaScript can't read, replaced on every
  refresh. Reusing an old one closes the session.
- **Closed by default.** Every route requires a session unless marked public. A test asks Nest for all its routes and fails if any of
  them doesn't declare who can use it.
- **A public demo that looks after itself.** It resets on its own, masks other people's emails, moderates text and limits requests.
- **From Supabase to a custom API.** The first version kept its rules in SQL functions and row-level policies. Moving them to NestJS made
  them testable, let the API share types with the web app, and put the logic in one place.

## Tests

- **API:** 159 unit tests and 229 end-to-end tests against a real PostgreSQL database, including simultaneous requests.
- **Web:** 224 tests for components, services, route guards and utilities.
- **Browser:** 5 Playwright scenarios with the real web app and API, including two people on the live map and scanning a ticket with a
  simulated camera.
- **CI:** GitHub Actions builds everything from scratch and runs all the tests on every pull request and every change to `main`.

## About

It started as a university assignment (Programación IV, UTN FRA, Argentina, 2026), and I kept building on it afterwards.

Author: Daniel Ceriana. The code is under the [MIT License](LICENSE), which doesn't cover the posters and titles of real movies
used as sample data: those belong to their owners.
