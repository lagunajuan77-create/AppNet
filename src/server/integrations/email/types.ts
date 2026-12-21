export type Email = {
  kind: "verificacion" | "recuperacion";
  to: string;
  subject: string;
  text: string;
  link: { label: string; url: string };
};
