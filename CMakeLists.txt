cmake_minimum_required(VERSION 3.24)
project(Kahrix VERSION 0.1.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

option(KAHRIX_WARNINGS_AS_ERRORS "Treat warnings as errors" ON)
option(KAHRIX_SANITIZE "Build with AddressSanitizer and UndefinedBehaviorSanitizer" OFF)
option(KAHRIX_BUILD_SERVER "Build the HTTP/JSON API server (downloads cpp-httplib and nlohmann/json)" ON)

add_library(kahrix_warnings INTERFACE)

target_compile_options(kahrix_warnings INTERFACE -Wall -Wextra -Wpedantic -Wshadow -Wconversion)

if(KAHRIX_WARNINGS_AS_ERRORS)
  target_compile_options(kahrix_warnings INTERFACE -Werror)
endif()

if(KAHRIX_SANITIZE)
  add_compile_options(-fsanitize=address,undefined -fno-omit-frame-pointer)
  add_link_options(-fsanitize=address,undefined)
endif()

find_package(GTest REQUIRED)
enable_testing()

add_subdirectory(engine)