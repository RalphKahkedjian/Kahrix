# Kahrix

**A home energy assistant for life with power cuts.**

In Lebanon, a home's electricity comes from a patchwork of sources: a few hours of EDL, a generator subscription with a hard amp limit, and, for many homes, solar panels and a battery. Every evening comes with the same questions: *Will the battery last the night? Can I run the water heater now? When should I do the laundry?*

Kahrix answers them. A C++ engine simulates your home's energy step by step, forecasts when the battery will run out, and tells you when it's safe to run each appliance. A mobile app shows it at a glance, and an AI assistant (in progress) lets you just ask.

> **Status:** the C++ engine, its CI pipeline, an HTTP API and the mobile app are complete. The AI assistant is in progress. See the [roadmap](#roadmap).

---

## Demo

A typical Beirut flat: a 5 kWh battery at 60%, 2.4 kW of solar, EDL from 06:00 to 09:00 and a 5A generator subscription from 17:00 to 23:00.

```text
$ ./build/engine/kahrix_cli
Time   Load    Solar   Grid    Battery   Soc   Source
00:00   350       0       0      +350   58% -
01:00   350       0       0      +350   51% -
02:00   350       0       0      +350   44% -
03:00   350       0       0      +350   37% -
04:00   350       0       0      +350   30% -
05:00   350       0       0      +350   23% -
05:30   350       0       0      +300   20% -   << CUT
05:45   350       0       0        +0   20% -   << CUT
06:00   350       0    2350     -2000   30% EDL
07:00   350     621    1729     -2000   70% EDL
08:00   350    1200       0        +0  100% EDL
  ...
12:00   350    2400       0        +0  100% -
  ...
17:00   350     621       0        +0  100% Generator
18:00   350       0     350        +0  100% Generator
  ...
23:00   350       0       0      +350   98% -

Summary
Lowest battery: 20%
First power cut: 05:30

Can water heater of 2000W from 20:00-21:00 run?
YES (Safe to run Water Heater)
Best start time: 06:00
```

The battery runs the house overnight and hits its 20% reserve at 05:30, so the lights go out until EDL arrives at 06:00. EDL then charges the battery at full speed, solar keeps it full through the day, and the generator covers the evening. Running the water heater at 20:00 is safe, because the full battery covers what the generator can't.

## The app

<p align="center">
  <img src="docs/screenshots/app-today.png" alt="Today screen: battery at 60%, no power cuts expected, running on the generator" width="260">
  <img src="docs/screenshots/app-appliances-safe.png" alt="Appliances screen: the washing machine is safe to run now" width="260">
  <img src="docs/screenshots/app-appliances-unsafe.png" alt="Appliances screen: the water heater is not safe now, earliest safe start 05:30 tomorrow" width="260">
</p>

The **Today** screen shows the battery level and the lowest it will reach, whether a power cut is coming, which source powers the house and until when, and the current load. A **W / A** switch shows power in watts or in amps, since generator subscriptions in Lebanon are sold in amps. The **Appliances** screen answers *"can I run it now?"*: the washing machine is safe, but the water heater would cause a power cut at 03:45, so the app gives the earliest safe start instead (05:30, when EDL comes on).

## Features

| | Feature | Status |
| --- | --- | --- |
| 🔋 | Battery model with reserve (state of charge, usable energy) | ✅ Done |
| ⏱️ | Time windows for EDL and generator schedules | ✅ Done |
| ☀️ | Solar production from a clear-sky curve or hourly weather data | ✅ Done |
| 📈 | Full-day simulation: who powers the house, battery charge and drain | ✅ Done |
| ⚠️ | Power-cut forecast: *"first power cut at 05:30"* | ✅ Done |
| ✅ | *"Can I run it?"* check for any appliance | ✅ Done |
| 🕐 | Earliest safe time to run an appliance | ✅ Done |
| 🌐 | HTTP API exposing the engine as JSON | ✅ Done |
| 📱 | React Native app: battery timeline, power sources, appliance check | ✅ Done |
| 🤖 | AI assistant that answers using the engine's real numbers | 🔨 In progress |

## How it works

```mermaid
flowchart LR
    App["📱 React Native app<br/>(Expo)"] -->|HTTP / JSON| Server["⚙️ C++ engine server<br/>(kahrix_server)"]
    App -->|chat| Agent["🤖 AI agent service<br/>(TypeScript)"]
    Agent -->|tool calls| Server
```

- **The C++ engine does all the maths.** `kahrix_server` wraps the engine in a small JSON API (`simulate`, `can_run`, `best_start`). The engine code itself is unchanged and shared with the CLI and the tests.
- **The app is a thin client.** It sends the home's setup to the server and draws the results, so it runs in Expo Go on a phone or in the browser.
- **The AI never does the maths.** The agent calls the same API as tools and only explains the results, so its answers are exact, not guessed.

Each simulation step works out the house's load and solar production, takes what it can from the first grid source that's on (EDL before the generator, up to its limit), covers the rest from the battery down to its reserve, and charges the battery from any surplus. Whatever nobody can supply is a power cut.

## Quality and CI

Every push to `main` runs a Jenkins pipeline (in Docker, on Linux):

| Stage | What it checks |
| --- | --- |
| **Configure** | CMake with Ninja, Release build |
| **Build** | GCC with `-Wall -Wextra -Wpedantic -Wshadow -Wconversion -Werror`: any warning fails the build |
| **Test** | all 28 GoogleTest unit tests, with results published in Jenkins |
| **Static analysis** | clang-tidy (`bugprone`, `performance`, `readability`, `modernize`), with any finding failing the build |
| **Sanitizers** | a separate Debug build with AddressSanitizer and UndefinedBehaviorSanitizer, running every test again |
| **Package** | archives the tested CLI, engine library and headers as build artifacts |

The `Package` stage only runs when every check above has passed, so every archived build is release-ready.

## Tech stack

| Layer | Technologies |
| --- | --- |
| Engine | C++17 · CMake · Ninja · GoogleTest |
| Quality | clang-tidy · AddressSanitizer · UndefinedBehaviorSanitizer |
| CI | Jenkins · Docker |
| API | C++ HTTP server (header-only HTTP + JSON libraries) |
| Mobile app | React Native · Expo · TypeScript |
| AI agent | TypeScript · LLM tool calling |

## Getting started

### Requirements

- A C++17 compiler (GCC 9+ or Clang 10+)
- CMake 3.24+
- Ninja
- GoogleTest
- clang-tidy (optional, for static analysis)

On **Windows (MSYS2 UCRT64)**:

```bash
pacman -S mingw-w64-ucrt-x86_64-gcc mingw-w64-ucrt-x86_64-cmake \
          mingw-w64-ucrt-x86_64-ninja mingw-w64-ucrt-x86_64-gtest \
          mingw-w64-ucrt-x86_64-clang-tools-extra
```

On **Ubuntu / Debian**:

```bash
sudo apt install build-essential cmake ninja-build libgtest-dev clang-tidy
```

### Build and test

```bash
git clone https://github.com/RalphKahkedjian/Kahrix.git
cd Kahrix

cmake -S . -B build -G Ninja
cmake --build build
ctest --test-dir build --output-on-failure
```

### Run the demo

```bash
./build/engine/kahrix_cli        # Linux / macOS
./build/engine/kahrix_cli.exe    # Windows (MSYS2)
```

### Run the app

The app needs the engine server running on your PC, and your phone on the same Wi-Fi.

```bash
# 1. Start the engine server (from the repo root, after building)
./build/engine/kahrix_server        # Linux / macOS
./build/engine/kahrix_server.exe    # Windows (MSYS2)

# 2. Start the app
cd app
npm install
npx expo start
```

Scan the QR code with Expo Go on your phone, or press `w` to open it in the browser. If the app can't reach the server, check that it listens on `0.0.0.0` and that your firewall allows it on private networks.

### Build options

| Option | Default | What it does |
| --- | --- | --- |
| `KAHRIX_WARNINGS_AS_ERRORS` | `ON` | Treat every compiler warning as an error |
| `KAHRIX_SANITIZE` | `OFF` | Build with AddressSanitizer and UndefinedBehaviorSanitizer (Linux) |

```bash
cmake -S . -B build-asan -G Ninja -DCMAKE_BUILD_TYPE=Debug -DKAHRIX_SANITIZE=ON
cmake --build build-asan
ctest --test-dir build-asan --output-on-failure
```

### Static analysis

```bash
clang-tidy -p build engine/src/solar.cpp engine/src/simulator.cpp engine/tools/kahrix_cli.cpp
```

## Project structure

```text
kahrix/
├── CMakeLists.txt              # root build: C++ standard, options, warnings, dependencies
├── Jenkinsfile                 # CI pipeline
├── .clang-tidy                 # static analysis rules
├── docs/screenshots/           # app screenshots used in this README
├── app/                        # React Native app (Expo + TypeScript)
│   ├── app.json                # app name, icons, dark splash screen
│   └── src/
│       ├── app/                # screens: Today, Appliances, tab layout
│       ├── api/                # client and types for the engine's HTTP API
│       ├── components/         # timeline chart, grid supply, hourly table, cards, W/A toggle
│       ├── data/               # demo home and appliance list
│       ├── lib/                # time, power sources, watts/amps conversion
│       ├── theme.ts            # colors and spacing
│       └── tokens.ts           # dark design tokens
└── engine/                     # the C++ energy engine
    ├── CMakeLists.txt          # engine library, CLI, server and tests
    ├── include/kahrix/         # public headers
    │   ├── model.hpp           # Battery, Interval, GridSource, Load, SolarArray, Home, Forecast
    │   ├── solar.hpp           # solar production
    │   ├── simulator.hpp       # simulate, can_run, best_start
    │   └── units.hpp           # watts / amps / amp-hours conversions (220 V)
    ├── src/                    # implementation
    │   ├── solar.cpp
    │   └── simulator.cpp
    ├── tests/                  # GoogleTest unit tests (30)
    └── tools/
        ├── kahrix_cli.cpp      # command-line demo
        └── kahrix_server.cpp   # HTTP API for the app and the agent
```

## Design notes

- **Time** is stored as minutes since midnight of the first day (`06:30` → `390`). Going past `1440` continues into the next day, so forecasts can run overnight.
- **Time windows** include their start and exclude their end (`[06:00, 09:00)`), so back-to-back windows never overlap.
- **Units are in the names**: `_w` for watts (power), `_wh` for watt-hours (energy), `_min` for minutes. Mixing up power and energy is the most common bug in this kind of code; the names make it visible.
- **Every member has a default value**, so no object is ever left with uninitialized memory.
- **The engine is plain data and free functions**, with no dependency on any UI or framework, so the same code runs in the CLI, the tests and the HTTP server.
- **"Can I run it?" compares two simulations**, with and without the appliance, so an appliance is only blamed for power cuts it actually causes.

## How this was built

- **C++ engine, tests, CMake setup, CI pipeline:** written by hand, step by step, as a learning project for C++, testing and CI.
- **React Native app and HTTP server:** built with [Claude Code](https://claude.com/claude-code) in VS Code, then reviewed and redesigned.
- **AI agent:** built by hand, to learn tool calling in depth.

## Roadmap

- [x] CMake project, GoogleTest setup
- [x] Battery, time windows, grid sources, loads
- [x] Solar production model
- [x] Day simulation and power-cut forecast
- [x] *Can I run it?* and best start time
- [x] Command-line demo
- [x] Strict warnings, sanitizers, clang-tidy
- [x] Jenkins pipeline in Docker, with tested build artifacts
- [x] C++ HTTP API server
- [x] React Native app (Expo): timeline and appliance check
- [ ] AI assistant with tool calling
