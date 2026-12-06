#pragma once

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cstdint>
#include <deque>
#include <mutex>
#include <string>
#include <thread>
#include <unordered_map>

namespace blog {

class IpRateLimiter {
public:
    IpRateLimiter(size_t max_requests, int window_seconds)
        : max_requests_(max_requests), window_(std::chrono::seconds(window_seconds)) {}

    bool allow(const std::string& ip) {
        auto now = std::chrono::steady_clock::now();
        std::lock_guard<std::mutex> lock(mu_);

        if (++cleanup_counter_ % 128 == 0) {
            for (auto it = buckets_.begin(); it != buckets_.end();) {
                auto& q = it->second;
                while (!q.empty() && now - q.front() > window_) q.pop_front();
                if (q.empty()) it = buckets_.erase(it);
                else ++it;
            }
        }

        auto& q = buckets_[ip];
        while (!q.empty() && now - q.front() > window_) {
            q.pop_front();
        }
        if (q.size() >= max_requests_) {
            return false;
        }
        q.push_back(now);
        return true;
    }

private:
    size_t max_requests_;
    std::chrono::seconds window_;
    std::mutex mu_;
    std::unordered_map<std::string, std::deque<std::chrono::steady_clock::time_point>> buckets_;
    size_t cleanup_counter_ = 0;
};

class TokenBucket {
public:
    explicit TokenBucket(int kbps) { set_rate_kbps(kbps); }

    void set_rate_kbps(int kbps) {
        std::lock_guard<std::mutex> lock(mu_);
        rate_bps_ = kbps <= 0 ? 0.0 : static_cast<double>(kbps) * 1024.0;
        burst_bytes_ = rate_bps_ > 0.0 ? std::max(65536.0, rate_bps_ * 0.5) : 0.0;
        tokens_ = burst_bytes_;
        last_ = std::chrono::steady_clock::now();
    }

    void consume(size_t bytes) {
        if (bytes == 0) return;
        while (true) {
            std::chrono::milliseconds wait_ms{0};
            {
                std::lock_guard<std::mutex> lock(mu_);
                if (rate_bps_ <= 0.0) return;
                auto now = std::chrono::steady_clock::now();
                double elapsed = std::chrono::duration<double>(now - last_).count();
                last_ = now;
                tokens_ = std::min(burst_bytes_, tokens_ + elapsed * rate_bps_);
                if (tokens_ >= static_cast<double>(bytes)) {
                    tokens_ -= static_cast<double>(bytes);
                    return;
                }
                double deficit = static_cast<double>(bytes) - tokens_;
                double wait_sec = deficit / rate_bps_;
                int ms = static_cast<int>(wait_sec * 1000.0);
                wait_ms = std::chrono::milliseconds(std::clamp(ms, 2, 40));
            }
            std::this_thread::sleep_for(wait_ms);
        }
    }

private:
    std::mutex mu_;
    double rate_bps_ = 0.0;
    double burst_bytes_ = 0.0;
    double tokens_ = 0.0;
    std::chrono::steady_clock::time_point last_ = std::chrono::steady_clock::now();
};

class BandwidthLimiter {
public:
    BandwidthLimiter(int global_kbps, int per_stream_kbps)
        : global_bucket_(global_kbps), per_stream_kbps_(per_stream_kbps) {}

    void update_limits(int global_kbps, int per_stream_kbps) {
        global_bucket_.set_rate_kbps(global_kbps);
        per_stream_kbps_.store(per_stream_kbps, std::memory_order_relaxed);
    }

    int per_stream_kbps() const {
        return per_stream_kbps_.load(std::memory_order_relaxed);
    }

    void throttle_global(size_t bytes) {
        global_bucket_.consume(bytes);
    }

private:
    TokenBucket global_bucket_;
    std::atomic<int> per_stream_kbps_;
};

} // namespace blog
