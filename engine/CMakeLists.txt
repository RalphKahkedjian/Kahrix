add_library(kahrix_engine STATIC
  src/solar.cpp
  src/simulator.cpp
)

add_library(kahrix::engine ALIAS kahrix_engine)

target_include_directories(kahrix_engine PUBLIC
  ${CMAKE_CURRENT_SOURCE_DIR}/include
)

target_link_libraries(kahrix_engine PRIVATE kahrix_warnings)

add_executable(kahrix_cli tools/kahrix_cli.cpp)
target_link_libraries(kahrix_cli PRIVATE kahrix::engine kahrix_warnings)

add_executable(kahrix_tests 
  tests/battery_test.cpp 
  tests/interval_test.cpp 
  tests/grid_test.cpp 
  tests/solar_test.cpp 
  tests/simulator_test.cpp
)

target_link_libraries(kahrix_tests PRIVATE
  kahrix::engine
  kahrix_warnings
  GTest::gtest_main 
)

include(GoogleTest)
gtest_discover_tests(kahrix_tests)