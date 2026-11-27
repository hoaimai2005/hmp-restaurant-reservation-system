interface BrandLogoProps {
  light?: boolean;
  variant?: "header" | "sidebar";
}

export function BrandLogo({ light = false, variant = "header" }: BrandLogoProps) {
  if (variant === "sidebar") {
    return (
      <div className="brand">
        <img
          src="/assets/image/logo.jpg"
          alt="Cơm Niêu An Nam"
          style={{
            width: "42px",
            height: "42px",
            borderRadius: "10px",
            objectFit: "cover",
            border: "1px solid rgba(255, 255, 255, 0.4)",
          }}
        />
        <div>
          <strong>CƠM NIÊU</strong>
          <span>AN NAM</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`logo ${light ? "light" : ""}`} style={{ gap: "12px" }}>
      <img
        src="/assets/image/logo.jpg"
        alt="Cơm Niêu An Nam"
        style={{
          width: "48px",
          height: "48px",
          borderRadius: "12px",
          objectFit: "cover",
          border: light ? "1px solid rgba(255,255,255,0.4)" : "1.5px solid #3B1A14",
        }}
      />
      <span>
        <b style={{ color: light ? "#fff" : "#3B1A14", fontSize: "14px", letterSpacing: "2.5px" }}>
          CƠM NIÊU
        </b>
        <strong
          style={{
            color: light ? "#fff" : "#9E3B28",
            fontSize: "21px",
            letterSpacing: "2px",
            marginTop: "3px",
          }}
        >
          AN NAM
        </strong>
      </span>
    </div>
  );
}

