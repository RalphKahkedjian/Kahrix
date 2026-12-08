add_library(kahrix_engine INTERFACE)
add_library(kahrix::engine ALIAS kahrix_engine)

target_include_directories(kahrix_engine INTERFACE
  ${CMAKE_CURRENT_SOURCE_DIR}/include
)

add_executable(kahrix_cli tools/kahrix_cli.cpp)
target_link_libraries(kahrix_cli PRIVATE kahrix::engine)