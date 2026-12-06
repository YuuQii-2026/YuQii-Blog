#pragma once

#include <winsock2.h>
#include <windows.h>
#include <bcrypt.h>

#include <array>
#include <cstdint>
#include <stdexcept>
#include <string>
#include <string_view>
#include <vector>

namespace blog {

inline std::string to_hex(const uint8_t* data, size_t len) {
    static constexpr char kHex[] = "0123456789abcdef";
    std::string out;
    out.resize(len * 2);
    for (size_t i = 0; i < len; ++i) {
        out[i * 2] = kHex[(data[i] >> 4) & 0x0F];
        out[i * 2 + 1] = kHex[data[i] & 0x0F];
    }
    return out;
}

class Sha256Stream {
public:
    Sha256Stream() { init(); }
    ~Sha256Stream() { cleanup(); }

    Sha256Stream(const Sha256Stream&) = delete;
    Sha256Stream& operator=(const Sha256Stream&) = delete;

    void init() {
        cleanup();
        if (BCryptOpenAlgorithmProvider(&alg_, BCRYPT_SHA256_ALGORITHM, nullptr, 0) != 0) {
            throw std::runtime_error("BCryptOpenAlgorithmProvider SHA256 failed");
        }
        DWORD hash_len = 0;
        DWORD cb_data = 0;
        if (BCryptGetProperty(alg_, BCRYPT_OBJECT_LENGTH, reinterpret_cast<PUCHAR>(&obj_len_),
                              sizeof(obj_len_), &cb_data, 0) != 0) {
            cleanup();
            throw std::runtime_error("BCryptGetProperty OBJECT_LENGTH failed");
        }
        if (BCryptGetProperty(alg_, BCRYPT_HASH_LENGTH, reinterpret_cast<PUCHAR>(&hash_len),
                              sizeof(hash_len), &cb_data, 0) != 0 || hash_len != 32) {
            cleanup();
            throw std::runtime_error("BCryptGetProperty HASH_LENGTH failed");
        }
        hash_obj_.resize(obj_len_);
        if (BCryptCreateHash(alg_, &hash_, hash_obj_.data(), obj_len_, nullptr, 0, 0) != 0) {
            cleanup();
            throw std::runtime_error("BCryptCreateHash failed");
        }
        initialized_ = true;
    }

    void update(const void* data, size_t size) {
        if (!initialized_ || size == 0) return;
        const auto* ptr = static_cast<const uint8_t*>(data);
        size_t remaining = size;
        while (remaining > 0) {
            ULONG chunk = static_cast<ULONG>(remaining > 0x40000000ULL ? 0x40000000ULL : remaining);
            if (BCryptHashData(hash_, const_cast<PUCHAR>(ptr), chunk, 0) != 0) {
                throw std::runtime_error("BCryptHashData failed");
            }
            ptr += chunk;
            remaining -= chunk;
        }
    }

    std::string final_hex() {
        std::array<uint8_t, 32> digest{};
        if (initialized_) {
            if (BCryptFinishHash(hash_, digest.data(), static_cast<ULONG>(digest.size()), 0) != 0) {
                cleanup();
                throw std::runtime_error("BCryptFinishHash failed");
            }
            cleanup();
        }
        return to_hex(digest.data(), digest.size());
    }

private:
    void cleanup() {
        if (hash_) {
            BCryptDestroyHash(hash_);
            hash_ = nullptr;
        }
        if (alg_) {
            BCryptCloseAlgorithmProvider(alg_, 0);
            alg_ = nullptr;
        }
        hash_obj_.clear();
        initialized_ = false;
    }

    BCRYPT_ALG_HANDLE alg_ = nullptr;
    BCRYPT_HASH_HANDLE hash_ = nullptr;
    DWORD obj_len_ = 0;
    std::vector<uint8_t> hash_obj_;
    bool initialized_ = false;
};

inline std::string sha256_hex(std::string_view input) {
    Sha256Stream s;
    s.update(input.data(), input.size());
    return s.final_hex();
}

inline std::string random_hex(size_t num_bytes) {
    std::vector<uint8_t> buf(num_bytes);
    if (BCryptGenRandom(nullptr, buf.data(), static_cast<ULONG>(buf.size()),
                        BCRYPT_USE_SYSTEM_PREFERRED_RNG) != 0) {
        throw std::runtime_error("BCryptGenRandom failed");
    }
    return to_hex(buf.data(), buf.size());
}

inline std::string pbkdf2_sha256_hex(std::string_view password, std::string_view salt,
                                     uint64_t iterations = 100000) {
    BCRYPT_ALG_HANDLE alg = nullptr;
    if (BCryptOpenAlgorithmProvider(&alg, BCRYPT_SHA256_ALGORITHM, nullptr,
                                    BCRYPT_ALG_HANDLE_HMAC_FLAG) != 0) {
        throw std::runtime_error("BCryptOpenAlgorithmProvider HMAC failed");
    }
    std::array<uint8_t, 32> derived{};
    NTSTATUS status = BCryptDeriveKeyPBKDF2(
        alg,
        reinterpret_cast<PUCHAR>(const_cast<char*>(password.data())),
        static_cast<ULONG>(password.size()),
        reinterpret_cast<PUCHAR>(const_cast<char*>(salt.data())),
        static_cast<ULONG>(salt.size()),
        iterations,
        derived.data(),
        static_cast<ULONG>(derived.size()),
        0
    );
    BCryptCloseAlgorithmProvider(alg, 0);
    if (status != 0) {
        throw std::runtime_error("BCryptDeriveKeyPBKDF2 failed");
    }
    return to_hex(derived.data(), derived.size());
}

inline bool constant_time_equals(std::string_view a, std::string_view b) {
    if (a.size() != b.size()) return false;
    volatile uint8_t diff = 0;
    for (size_t i = 0; i < a.size(); ++i) {
        diff |= static_cast<uint8_t>(a[i]) ^ static_cast<uint8_t>(b[i]);
    }
    return diff == 0;
}

} // namespace blog
