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
  tests/units_test.cpp
)

target_link_libraries(kahrix_tests PRIVATE
  kahrix::engine
  kahrix_warnings
  GTest::gtest_main 
)

include(GoogleTest)
gtest_discover_tests(kahrix_tests)

# HTTP/JSON API server
# Both libraries are single headers, downloaded once at configure time and
# checked against a pinned SHA-256. They are added as SYSTEM includes so the
# strict warning flags apply to our code only, not to third-party headers.
if(KAHRIX_BUILD_SERVER)
  set(KAHRIX_THIRD_PARTY_DIR ${CMAKE_BINARY_DIR}/_deps/include)

  file(DOWNLOAD
    https://raw.githubusercontent.com/yhirose/cpp-httplib/v0.70.0/httplib.h
    ${KAHRIX_THIRD_PARTY_DIR}/httplib.h
    EXPECTED_HASH SHA256=afeedaf2711c84793bfd09c9a20abf1b67747163f9b0be72f860e93de8ddba55
    TLS_VERIFY ON
  )

  file(DOWNLOAD
    https://github.com/nlohmann/json/releases/download/v3.12.0/json.hpp
    ${KAHRIX_THIRD_PARTY_DIR}/nlohmann/json.hpp
    EXPECTED_HASH SHA256=aaf127c04cb31c406e5b04a63f1ae89369fccde6d8fa7cdda1ed4f32dfc5de63
    TLS_VERIFY ON
  )

  add_library(kahrix_third_party INTERFACE)
  target_include_directories(kahrix_third_party SYSTEM INTERFACE ${KAHRIX_THIRD_PARTY_DIR})

  find_package(Threads REQUIRED)
  target_link_libraries(kahrix_third_party INTERFACE Threads::Threads)
  if(WIN32)
    target_link_libraries(kahrix_third_party INTERFACE ws2_32)
  endif()

  add_executable(kahrix_server tools/kahrix_server.cpp)
  target_link_libraries(kahrix_server PRIVATE kahrix::engine kahrix_third_party kahrix_warnings)
endif()