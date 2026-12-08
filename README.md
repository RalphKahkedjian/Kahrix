# Kahrix

**A home energy assistant for life with power cuts.**

In Lebanon, a home's electricity comes from a patchwork of sources: a few hours of EDL, a generator subscription with a hard amp limit, and, for many homes, solar panels and a battery. Every evening comes with the same questions: *Will the battery last the night? Can I run the water heater now? When should I do the laundry?*

Kahrix answers them. A C++ engine simulates your home's energy hour by hour, forecasts when the battery will run out, and tells you when it's safe to run each appliance. A mobile app shows it at a glance, and an AI assistant lets you just ask.

> 🚧 **Status:** in active development. The C++ engine is being built first; the app and AI assistant come next. See the [roadmap](#roadmap).

---

## Features

| | Feature | Status |
|---|---|---|
| 🔋 | Battery model with reserve (state of charge, usable energy) | ✅ Done |
| ⏱️ | Time windows for EDL and generator schedules | ✅ Done |
| ☀️ | Solar production from a clear-sky curve or hourly weather data | ✅ Done |
| 📈 | Full-day simulation: who powers the house, battery charge and drain | 🔨 In progress |
| ⚠️ | Power-cut forecast: *"battery hits 20% at 21:40"* | ⏳ Planned |
| ✅ | *"Can I run it now?"* check for any appliance | ⏳ Planned |
| 🕐 | Earliest safe time to run an appliance | ⏳ Planned |
| 📱 | React Native app: battery gauge, power timeline, appliances | ⏳ Planned |
| 🤖 | AI assistant that answers using the engine's real numbers | ⏳ Planned |

## How it works

```mermaid
flowchart LR
    App["📱 React Native app"] -->|native module| Engine["⚙️ C++ engine<br/>(runs on the phone, works offline)"]
    App -->|chat| Agent["🤖 AI agent service<br/>(TypeScript)"]
    Agent -->|tool calls| Engine
    Weather["☁️ Open-Meteo"] -->|hourly solar forecast| App
```

- **The engine runs on the phone.** Power cuts often take the internet down with them, which is exactly when you need the app. Forecasts work offline.
- **The AI never does the maths.** The agent calls the C++ engine for every number and only explains the results, so answers are exact, not guessed.

## Tech stack

| Layer | Technologies |
|---|---|
| Engine | C++17 · CMake · GoogleTest |
| Mobile app | React Native · Expo · TypeScript |
| AI agent | TypeScript · LLM tool calling |
| CI/CD | Jenkins · Docker |

## Getting started

### Requirements

- A C++17 compiler (GCC 9+ or Clang 10+)
- CMake 3.24+
- Ninja
- GoogleTest

On **Windows (MSYS2 UCRT64)**:

```bash
pacman -S mingw-w64-ucrt-x86_64-gcc mingw-w64-ucrt-x86_64-cmake \
          mingw-w64-ucrt-x86_64-ninja mingw-w64-ucrt-x86_64-gtest
```

On **Ubuntu / Debian**:

```bash
sudo apt install build-essential cmake ninja-build libgtest-dev
```

### Build and test

```bash
git clone https://github.com/<your-username>/kahrix.git
cd kahrix

cmake -S . -B build -G Ninja
cmake --build build
ctest --test-dir build --output-on-failure
```

### Run the demo

```bash
./build/engine/kahrix_cli        # Linux / macOS
./build/engine/kahrix_cli.exe    # Windows (MSYS2)
```

## Project structure

```
kahrix/
├── CMakeLists.txt              # root build: C++ standard, dependencies
└── engine/                     # the C++ energy engine
    ├── CMakeLists.txt          # engine library, CLI and tests
    ├── include/kahrix/         # public headers
    │   ├── model.hpp           # Battery, Interval, GridSource, Load, SolarArray
    │   └── solar.hpp           # solar production
    ├── src/                    # implementation
    │   └── solar.cpp
    ├── tests/                  # GoogleTest unit tests
    └── tools/
        └── kahrix_cli.cpp      # command-line demo
```

## Design notes

- **Time** is stored as minutes since midnight of the first day (`06:30` → `390`). Going past `1440` continues into the next day, so forecasts can run overnight.
- **Time windows** include their start and exclude their end (`[06:00, 09:00)`), so back-to-back windows never overlap.
- **Units are in the names**: `_w` for watts (power), `_wh` for watt-hours (energy), `_min` for minutes. Mixing up power and energy is the most common bug in this kind of code; the names make it visible.
- **Every member has a default value**, so no object is ever left with uninitialized memory.

## Roadmap

- [x] CMake project, GoogleTest setup
- [x] Battery, time windows, grid sources, loads
- [x] Solar production model
- [ ] Day simulation and power-cut forecast
- [ ] *Can I run it?* and best start time
- [ ] Strict warnings, sanitizers, clang-tidy
- [ ] Jenkins pipeline in Docker
- [ ] React Native app with the C++ engine as a native module
- [ ] AI assistant with tool calling
- [ ] Release on Google Play
