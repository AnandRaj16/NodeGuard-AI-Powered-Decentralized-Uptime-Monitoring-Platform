import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
    return new ImageResponse(
        (
            <div
                style={{
                    width: "100%",
                    height: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "#7C3AED",
                    borderRadius: 8,
                }}
            >
                <svg
                    width="22"
                    height="22"
                    viewBox="0 0 28 28"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                >
                    <path
                        d="M14 2.5 L4.5 6 V14 C4.5 19.5 9 23.5 14 24.5 C19 23.5 23.5 19.5 23.5 14 V6 L14 2.5 Z"
                        fill="white"
                        fillOpacity="0.15"
                        stroke="white"
                        strokeWidth="1.75"
                        strokeLinejoin="round"
                    />
                    <path
                        d="M7.5 14 L10.25 14 L11.75 10.75 L14 17.5 L15.75 12.75 L17 14 L20.5 14"
                        stroke="white"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            </div>
        ),
        { ...size }
    );
}
