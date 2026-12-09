#include <gtest/gtest.h>
#include "kahrix/simulator.hpp"

TEST(Simulate, StepCount) {
  kahrix::Home home;
  kahrix::SimConfig cfg;

  kahrix::Forecast fc = kahrix::simulate(home, cfg);
  EXPECT_EQ(fc.steps.size(), 96u);
}

TEST(Simulate, BaseLoadEveryStep) {
  kahrix::Home home;
  home.base_load_w = 300;

  kahrix::SimConfig cfg;
  kahrix::Forecast fc = kahrix::simulate(home, cfg);

  for(const kahrix::Step& step: fc.steps) {
    EXPECT_DOUBLE_EQ(step.load_w, 300.0);
  }
}

TEST(Simulate, ApplianceAddsLoadOnlyWhenOn) {
  kahrix::Home home;
  home.base_load_w = 300;
  home.loads.push_back(
    {"heater", 2000, {0, 60}}
  );

  kahrix::SimConfig cfg;

  kahrix::Forecast fc = kahrix::simulate(home, cfg);

  ASSERT_GE(fc.steps.size(), 5u);
  EXPECT_DOUBLE_EQ(fc.steps[0].load_w, 2300);
  EXPECT_DOUBLE_EQ(fc.steps[4].load_w, 300); 
}

TEST(Grid, GeneratorIsCappedAtMax) {
  kahrix::Home home;
  home.base_load_w = 1600;

  kahrix::GridSource gen;
  gen.max_w = 1100;
  gen.on.push_back({0, 60});
  home.grid.push_back(gen);

  kahrix::SimConfig cfg;
  kahrix::Forecast fc = kahrix::simulate(home, cfg);
  ASSERT_FALSE(fc.steps.empty());
  EXPECT_DOUBLE_EQ(fc.steps[0].grid_w, 1100); 
}

TEST(Grid, FirstSourceWins) {
  kahrix::Home home;
  home.base_load_w = 500;

  kahrix::GridSource edl;
  edl.name = "EDL";
  edl.max_w = 4000;
  edl.on.push_back({0, 60});

  kahrix::GridSource generator;
  generator.name = "Generator";
  generator.max_w = 1100;
  generator.on.push_back({0, 60});

  home.grid.push_back(edl);
  home.grid.push_back(generator);

  kahrix::SimConfig cfg;
  kahrix::Forecast fc = kahrix::simulate(home, cfg);

  ASSERT_FALSE(fc.steps.empty());
  EXPECT_EQ(fc.steps[0].grid_name, "EDL");
}

TEST(Discharge, OutageWhenHitsReserve) {
  kahrix::Home home;

  home.battery.capacity_wh = 1000;
  home.battery.charge_wh = 1000;
  home.battery.max_discharge_w = 3000;

  home.base_load_w = 400;

  kahrix::SimConfig cfg;
  cfg.horizon_min = 240;

  kahrix::Forecast fc = kahrix::simulate(home, cfg);
  EXPECT_EQ(fc.first_outage_min, 120);
}

TEST(Discharge, CoversGeneratorShortFall) {
  kahrix::Home home;

  home.battery.capacity_wh = 5000;
  home.battery.charge_wh = 5000;
  home.battery.max_discharge_w = 3000;

  home.base_load_w = 1600;

  kahrix::GridSource gen;
  gen.name = "Generator";
  gen.max_w = 1100;
  gen.on.push_back({0, 60});

  home.grid.push_back(gen);

  kahrix::SimConfig cfg;
  cfg.horizon_min = 60;

  kahrix::Forecast fc = kahrix::simulate(home, cfg);

  ASSERT_FALSE(fc.steps.empty());

  EXPECT_DOUBLE_EQ(fc.steps[0].grid_w, 1100.0);
  EXPECT_DOUBLE_EQ(fc.steps[0].battery_w, 500.0);
  EXPECT_EQ(fc.first_outage_min, -1);
}

TEST(Charge, GridChargesBattery) {
  kahrix::Home home;

  home.battery.capacity_wh = 5000;
  home.battery.charge_wh = 2500;
  home.battery.max_charge_w = 2000;

  home.base_load_w = 300;

  kahrix::GridSource edl;

  edl.name = "EDL";
  edl.max_w = 4000;
  edl.on.push_back({0, 60});

  home.grid.push_back(edl);

  kahrix::SimConfig cfg;
  cfg.horizon_min = 60;

  kahrix::Forecast fc = kahrix::simulate(home, cfg);
  ASSERT_FALSE(fc.steps.empty());
  
  EXPECT_DOUBLE_EQ(fc.steps[0].battery_w, -2000.0);
  EXPECT_DOUBLE_EQ(fc.steps[0].grid_w, 2300.0);
  EXPECT_DOUBLE_EQ(fc.steps.back().soc, 0.9);
}

TEST(CanRun, HeaterOnSmallBatteryIsUnsafe) {
  kahrix::Home home;

  home.battery.capacity_wh = 2000;
  home.battery.charge_wh = 1200;
  home.battery.max_discharge_w = 3000;

  home.base_load_w = 200;

  kahrix::SimConfig cfg;
  cfg.horizon_min = 180;

  kahrix::Load heater{"heater", 2000, {0, 60}};
  kahrix::RunCheck rc = kahrix::can_run(home, heater, cfg);

  EXPECT_FALSE(rc.safe);
  EXPECT_LT(rc.problem_at_min, 60);
  EXPECT_GE(rc.problem_at_min, 0);
}

TEST(BestStart, WaitsForEdl) {
  kahrix::Home home;

  home.battery.capacity_wh = 2000;
  home.battery.charge_wh = 1000;
  home.battery.max_discharge_w = 3000;

  home.base_load_w = 200;

  kahrix::GridSource edl;
  edl.name = "EDL";
  edl.max_w = 4000;
  edl.on.push_back({120, 240});

  home.grid.push_back(edl);

  kahrix::SimConfig cfg;
  cfg.horizon_min = 360;

  int start = kahrix::best_start(home, 2500, 60, cfg);

  EXPECT_EQ(start, 120);
}