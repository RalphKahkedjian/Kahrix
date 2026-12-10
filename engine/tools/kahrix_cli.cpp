#include <cstdio>
#include "kahrix/simulator.hpp"

// helper function
void print_time(int t) {
  int hours = (t / 60) % 24;
  int minutes = t % 60;
  std::printf("%02d:%02d", hours, minutes);
}

int main() {

  kahrix::Home home;

  home.base_load_w = 350;

  home.battery.capacity_wh = 5000;
  home.battery.charge_wh = 3000;
  home.battery.max_charge_w = 2000;
  home.battery.max_discharge_w = 3000;

  home.solar.peak_w = 2400;

  kahrix::GridSource edl;
  edl.name = "EDL";
  edl.max_w = 4000;
  edl.on.push_back({360,540});

  kahrix::GridSource generator;
  generator.name = "Generator";
  generator.max_w = 1100;
  generator.on.push_back({1020,1380});

  home.grid.push_back(edl);
  home.grid.push_back(generator);

  kahrix::SimConfig cfg;
  kahrix::Forecast fc = kahrix::simulate(home, cfg);

  std::printf("Time   Load    Solar   Grid    Battery   Soc   Source\n");
  
  for(const auto& s: fc.steps)
  {
    if (s.t_min % 60 != 0 && s.unmet_w <= 0){
      continue;
    }

    print_time(s.t_min);
    std::printf(" %5.0f   %5.0f   %5.0f   %+7.0f  %3.0f%%",
                  s.load_w, s.solar_w, s.grid_w, s.battery_w, s.soc * 100);

    if (s.grid_name.empty()) {
      std::printf(" -");
    } else {
      std::printf(" %s", s.grid_name.c_str());
    }

    if (s.unmet_w > 0) {
      std::printf("   << CUT");
    }

    std::printf("\n");
  }
  
  std::printf("\nSummary\n");
  std::printf("Lowest battery: %.0f%%\n", fc.min_soc * 100);

  if (fc.first_outage_min == -1) {
    std::printf("No power cuts expected today.\n");
  } else {
    std::printf("First power cut: ");
    print_time(fc.first_outage_min);
    std::printf("\n");
  }

  std::printf("\nCan water heater of 2000W from 20:00-21:00 run?\n");

  kahrix::Load heater;
  heater.name = "Water Heater";
  heater.watts = 2000;
  heater.when = {1200, 1260};

  kahrix::RunCheck rc = kahrix::can_run(home, heater, cfg);
  std::printf("%s (%s)\n", rc.safe ? "YES" : "NO", rc.reason.c_str());

  int bestStart = kahrix::best_start(home, heater.watts, 60, cfg);
  if (bestStart == -1) {
    std::printf("No safe time today\n");
  }
  else {
    std::printf("Best start time: ");
    print_time(bestStart);
    std::printf("\n");
  }

  return 0;
}