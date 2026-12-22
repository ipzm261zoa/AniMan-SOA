import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    transpilePackages: ["@animan/contracts"],
    images: {
        remotePatterns: [
            {
                protocol: "https",
                hostname: "res.cloudinary.com",
            },
            {
                protocol: "https",
                hostname: "lh3.googleusercontent.com",
            },
            {
                protocol: "https",
                hostname: "abs.twimg.com",
            },
        ],
    },
};

export default nextConfig;
