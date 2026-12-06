cmake_minimum_required(VERSION 3.20)
project(GlassBlogServer LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

if(MSVC)
    set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
    add_compile_options(/utf-8 /W3)
    add_compile_options($<$<CONFIG:Release>:/O2>)
    add_compile_definitions(
        WIN32_LEAN_AND_MEAN
        NOMINMAX
        _CRT_SECURE_NO_WARNINGS
        UNICODE
        _UNICODE
        _WIN32_WINNT=0x0A00
    )
endif()

add_library(sqlite3_lib STATIC
    third_party/sqlite3.c
)
target_include_directories(sqlite3_lib PUBLIC third_party)
target_compile_definitions(sqlite3_lib PRIVATE
    SQLITE_THREADSAFE=1
    SQLITE_ENABLE_FTS5=1
    SQLITE_DEFAULT_MEMSTATUS=0
    SQLITE_MAX_EXPR_DEPTH=0
)
if(MSVC)
    target_compile_options(sqlite3_lib PRIVATE /w)
endif()

add_executable(blog-server
    src/main.cpp
    src/db.cpp
)
target_include_directories(blog-server PRIVATE
    src
    third_party
)
target_link_libraries(blog-server PRIVATE
    sqlite3_lib
    ws2_32
    bcrypt
    psapi
)
set_target_properties(blog-server PROPERTIES
    OUTPUT_NAME "blog-server"
    RUNTIME_OUTPUT_DIRECTORY "${CMAKE_BINARY_DIR}"
)
