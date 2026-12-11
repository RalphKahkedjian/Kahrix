#include <gtest/gtest.h>
#include "kahrix/model.hpp"

TEST(Battery, SocIsFractionOfCapacity) {
    kahrix::Battery battery;
    battery.capacity_wh = 5000;
    battery.charge_wh = 3000;
    
    EXPECT_DOUBLE_EQ(battery.soc(), 0.7);
}

TEST(Battery, FullBatteryIsOne) {
    kahrix::Battery battery;
    battery.capacity_wh = 5000;
    battery.charge_wh = 5000;

    EXPECT_DOUBLE_EQ(battery.soc(), 1.0);
}

TEST(Battery, EmptyBatteryIsZero) {
    kahrix::Battery battery;
    battery.capacity_wh = 5000;
    battery.charge_wh = 0;

    EXPECT_DOUBLE_EQ(battery.soc(), 0.0);
}

TEST(Battery, ZeroCapacityIsSafe) {
    kahrix::Battery battery;
    battery.capacity_wh = 0;
    battery.charge_wh = 0;

    EXPECT_DOUBLE_EQ(battery.soc(), 0.0);
}

TEST(Battery, ReserveIsCapacityTimesMinSoc) {
    kahrix::Battery battery;
    battery.capacity_wh = 5000;

    EXPECT_DOUBLE_EQ(battery.reserve_wh(), 1000);
}