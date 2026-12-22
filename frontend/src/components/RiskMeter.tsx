import React from "react";

interface RiskMeterProps {
  label: string;
  score: number;
  level: string;
}

export const RiskMeter: React.FC<RiskMeterProps> = ({ label, score, level }) => {
  const color = score >= 65 ? "#dc2626" : score >= 35 ? "#d97706" : "#059669";
  return (
    <div className="risk-meter">
      <div className="risk-meter-head">
        <span>{label}</span>
        <span style={{ color }}>
          {score}/100 ({level})
        </span>
      </div>
      <div className="risk-bar-bg">
        <div
          className="risk-bar-fill"
          style={{ width: `${Math.min(Math.max(score, 0), 100)}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
};
