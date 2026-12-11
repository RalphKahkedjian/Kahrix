#pragma once

#include <string>
#include <vector>
#include <algorithm>

namespace kahrix
{
  
  // Interval
  struct Interval
  {
    int start_min = 0;
    int end_min = 0;
    bool contains(int t) const {
      return t >= start_min && t < end_min;
    }
  };

  // GridSource
  struct GridSource
  {
    std::string name;
    double max_w = 0.0;
    std::vector<Interval> on;
    bool available(int t) const {
      return std::any_of(on.begin(), on.end(), [t](const Interval& interval) {
        return interval.contains(t);
      });
    }
  };

  //Load
  struct Load
  {
    std::string name;
    double watts = 0.0;
    Interval when;
  };

  // Battery
  struct Battery
  {
    double capacity_wh = 0.0;
    double charge_wh = 0.0;
    double min_soc = 0.2;
    double max_charge_w = 0.0;
    double max_discharge_w = 0.0;

    double soc() const {
      return capacity_wh > 0 ? charge_wh / capacity_wh : 0.0;
    }

    double reserve_wh() const {
      return capacity_wh * min_soc;
    }
  };

  // SolarArray
  struct SolarArray
  {
    double peak_w = 0.0;
    std::vector<double> hourly_factor;
  };
  
  // Home
  struct Home
  {
    Battery battery;
    SolarArray solar;
    std::vector<GridSource> grid;
    double base_load_w = 0.0;
    std::vector<Load> loads;
  };

  // Step
  struct Step
  {
    int t_min = 0;
    double load_w = 0.0;
    double solar_w = 0.0;
    double grid_w = 0.0;
    std::string grid_name;
    double battery_w = 0.0;
    double soc = 0.0;
    double unmet_w = 0.0;
  };

  struct Forecast
  {
    std::vector<Step> steps;
    double min_soc = 1.0;
    double unmet_wh = 0.0;
    int first_outage_min = -1;
  };

  struct RunCheck
  {
    bool safe = false;
    std::string reason;
    int problem_at_min = -1;
  };

} // namespace kahrix