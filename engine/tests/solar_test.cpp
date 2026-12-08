#include <gtest/gtest.h>
#include "kahrix/solar.hpp"
#include <vector>

TEST(ClearSky, ZeroAtNight) {
  EXPECT_DOUBLE_EQ(kahrix::clear_sky_factor(180), 0.0);
}

TEST(Solar, NoonUsesPeak) {
  kahrix::SolarArray solar;
  solar.peak_w = 2400;

  EXPECT_NEAR(kahrix::solar_watts(solar, 720), 2400.0, 1e-6);
}

TEST(Solar, HourlyFactorOverrides) {
  kahrix::SolarArray solar;
  solar.peak_w = 2400;
  solar.hourly_factor = std::vector<double>(24, 0.5);

  EXPECT_DOUBLE_EQ(kahrix::solar_watts(solar, 720), 1200.0);
}