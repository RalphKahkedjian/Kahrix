#include <gtest/gtest.h>
#include "kahrix/units.hpp"

TEST(Units, FiveAmpSubscriptionIs1100Watts) {
  EXPECT_DOUBLE_EQ(kahrix::amps_to_watts(5), 1100.0);
}

TEST(Units, ZeroVoltsIsSafe) {
  EXPECT_DOUBLE_EQ(kahrix::watts_to_amps(2200, 0), 0.0);
}

