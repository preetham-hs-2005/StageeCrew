import React from "react";
import { TriangleAlert, LoaderCircle } from "lucide-react";
export function Brand() {
  return (
    <span className="brand">
      <img src="/mark.svg" alt="" />
      <span>
        StageeCrew<span className="brand-point">.</span>
      </span>
    </span>
  );
}
export function Notice({ children }) {
  return children ? (
    <div className="notice" role="alert">
      <TriangleAlert size={17} />
      <span>{children}</span>
    </div>
  ) : null;
}
export function Primary({ busy, children, ...props }) {
  return (
    <button className="primary" disabled={busy || props.disabled} {...props}>
      {busy ? <LoaderCircle className="spin" size={17} /> : null}
      {children}
    </button>
  );
}
export function CardTitle({ icon: Icon, title, aside }) {
  return (
    <div className="card-title">
      <div>
        <Icon size={20} />
        <h2>{title}</h2>
      </div>
      {aside}
    </div>
  );
}
