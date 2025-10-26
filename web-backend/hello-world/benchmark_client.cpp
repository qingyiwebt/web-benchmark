#include <cstdio>
#include <iostream>
#include <memory>
#include <stdexcept>
#include <string>
#include <string_view>
#include <array>
#include <iomanip>
#include <utility>
#include <thread>

// from https://stackoverflow.com/a/478960
std::string exec(const char *cmd)
{
    std::array<char, 128> buffer;
    std::string result;
    std::unique_ptr<FILE, decltype(&pclose)> pipe(popen(cmd, "r"), pclose);
    if (!pipe)
    {
        throw std::runtime_error("popen() failed!");
    }
    while (fgets(buffer.data(), static_cast<int>(buffer.size()), pipe.get()) != nullptr)
    {
        result += buffer.data();
    }
    return result;
}

// from https://gist.github.com/Roout/dd28046e5b478188b108e1b6f936e41d
constexpr std::string_view trim(
    std::string_view text,
    std::string_view exclude = " \n\r\t\v\0")
{
    if (const size_t leftShift = text.find_first_not_of(exclude);
        leftShift != std::string_view::npos)
    {
        text.remove_prefix(leftShift);
    }
    else
    {
        return {};
    }

    if (const size_t rightShift = text.find_last_not_of(exclude);
        rightShift != std::string_view::npos)
    {
        text.remove_suffix(text.size() - rightShift - 1);
    }
    else
    {
        return {};
    }

    return text;
}

double get_iops(std::string_view input)
{
    auto beginpos = input.find("Transfer/sec:");
    auto endpos = input.find("\n", beginpos);
    auto val = trim(input.substr(beginpos + 13, endpos - beginpos));
    auto unit = val.substr(val.size() - 2);
    auto num = std::string(val.substr(0, val.size() - 2));

    return std::stod(num) * (unit == "KB" ? 0.001 : 1);
}

double get_qps(std::string_view input)
{
    auto beginpos = input.find("Requests/sec:");
    auto endpos = input.find("\n", beginpos);
    auto val = std::string(trim(input.substr(beginpos + 13, endpos - beginpos)));

    return std::stod(val);
}

auto main(int argc, char **argv) -> int
{
    using namespace std::chrono_literals;

    std::string command = "wrk -c100 -d5s ";
    if (argc > 1)
    {
        command += argv[1];
    }
    else
    {
        command += "http://127.0.0.1:32000";
    }

    exec(command.c_str());
    double avg_iops = 0;
    double avg_qps = 0;

    for (size_t i = 0; i < 3; i++)
    {
        auto t = exec(command.c_str());
        auto iops = get_iops(t);
        auto qps = get_qps(t);
        avg_iops += iops;
        avg_qps += qps;

        std::cout << "Qps: " << std::fixed << std::setprecision(2) << qps << ", Iops: " << iops << std::endl;
        std::this_thread::sleep_for(1s);
    }

    avg_iops /= 3;
    avg_qps /= 3;

    std::cout << "Total -> Qps: " << std::fixed << std::setprecision(2) << avg_qps << ", Iops: " << avg_iops << std::endl;
}