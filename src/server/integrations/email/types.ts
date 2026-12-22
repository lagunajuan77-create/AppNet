export type Email = {
  kind: "verificacion" | "recuperacion" | "invitacion";
  to: string;
  subject: string;
  text: string;
  link: { label: string; url: string };
};
