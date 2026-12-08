#include <gtest/gtest.h>
#include "kahrix/model.hpp"

TEST(Interval, ContainsTimeInside) {
  kahrix::Interval interval;
  interval.start_min = 360;
  interval.end_min = 540;

  EXPECT_TRUE(interval.contains(400));
}

TEST(Interval, IncludesStart) {
  kahrix::Interval interval;
  interval.start_min = 360;
  interval.end_min = 540;

  EXPECT_TRUE(interval.contains(360));
}

TEST(Interval, ExcludesEnd) {
  kahrix::Interval interval;
  interval.start_min = 360;
  interval.end_min = 540;

  EXPECT_FALSE(interval.contains(540));
}

TEST(Interval, ExcludesBefore) {
  kahrix::Interval interval;
  interval.start_min = 360;
  interval.end_min = 540;

  EXPECT_FALSE(interval.contains(359));
}

TEST(Interval, EmptyIntervalContainsNothing) {
  kahrix::Interval interval;
  interval.start_min = 360;
  interval.end_min = 360;

  EXPECT_FALSE(interval.contains(360));
}