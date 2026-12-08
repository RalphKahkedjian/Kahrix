// Includes:
// <cstdio> for std::printf, or <iostream> if you prefer std::cout
// "kahrix/model.hpp" for your Battery. Use quotes, not <>, because it's your own header.
// int main()
// Inside main:
// Create a kahrix::Battery variable, e.g. battery.
// Set capacity_wh to 5000.
// Set charge_wh to 3000.
// Leave min_soc alone. It already defaults to 0.2.
// Print two things:
// The state of charge as a percentage: soc() returns 0.6, so multiply by 100.
// The reserve: reserve_wh(), which should be 1000.

// With printf, use %.0f to print a double with no decimals, and %% to print a literal % sign.

// return 0; at the end.

// Expected output, something like:

// Battery: 60% (reserve 1000 Wh)

#include <iostream>
#include "kahrix/model.hpp"

int main() {
  kahrix::Battery battery;
  battery.capacity_wh = 5000;
  battery.charge_wh = 3000;

  std::cout << "State of charge: " << battery.soc() * 100 << "%" << "\n";
  std::cout << "Reserve: " << battery.reserve_wh() << " Wh\n";

  return 0;
}