#include <gtest/gtest.h>
#include "kahrix/model.hpp"

class GridSourceTest : public ::testing::Test {
  protected:
    kahrix::GridSource edl;
    void SetUp() override {
      edl.name = "EDL";
      edl.max_w = 4000;
      edl.on.push_back(
        {360,540}
      );
      edl.on.push_back(
        {1080, 1200}
      );
    }
};

TEST_F(GridSourceTest, AvailableInFirstWindow) {
  EXPECT_TRUE(edl.available(400));
}

TEST_F(GridSourceTest, AvailableInSecondWindow) {
  EXPECT_TRUE(edl.available(1100));
}

TEST_F(GridSourceTest, NotAvailableBetweenWindows) {
  EXPECT_FALSE(edl.available(700));
}

TEST_F(GridSourceTest, NotAvailableAtEndOfWindow) {
  EXPECT_FALSE(edl.available(540));
}

TEST_F(GridSourceTest, NoWindowsMeansNeverAvailable) {
  edl.on.clear();
  EXPECT_FALSE(edl.available(400));
}