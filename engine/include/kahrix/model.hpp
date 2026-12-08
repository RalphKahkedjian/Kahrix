#pragma once

namespace kahrix
{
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
} // namespace kahrix