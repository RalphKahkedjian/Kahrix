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


