import type { Metadata } from "next";
import Link from "next/link";
import { getTeam } from "@/modules/team/members";
import styles from "../business.module.css";
import { removeMemberAction, revokeInvitationAction } from "./actions";
import { InviteForm } from "./invite-form";
import team from "./team.module.css";

export const metadata: Metadata = { title: "Equipo · AppNet" };

export default async function TeamPage({
  params,
}: PageProps<"/panel/[negocio]/equipo">) {
  const slug = (await params).negocio;
  const { workMode, timeZone, members, invitations } = await getTeam(slug);
  const dates = new Intl.DateTimeFormat("es", { dateStyle: "long", timeZone });

  return (
    <main className={styles.main}>
      <h1 className={styles.title}>Equipo</h1>
      <div className={styles.forms}>
        <section className={styles.card}>
          <h2>Personas</h2>
          <ul className={team.list} aria-label="Personas">
            {members.map(({ id, role, user }) => (
              <li key={id}>
                <div className={team.person}>
                  <strong>{user.name}</strong>
                  <span>{user.email}</span>
                </div>
                {role === "OWNER" ? (
                  <span className={team.role}>Propietario</span>
                ) : (
                  <details className={team.remove}>
                    <summary>Quitar</summary>
                    <form action={removeMemberAction.bind(null, slug, id)}>
                      <p>
                        Dejará de ver el negocio y sus próximas visitas quedarán
                        sin asignar. Su cuenta no se borra.
                      </p>
                      <button type="submit">Sí, quitar</button>
                    </form>
                  </details>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.card}>
          <h2>Invitar</h2>
          {workMode === "TEAM" ? (
            <>
              <p className={team.help}>
                Podrá ver el negocio, pero no cambiar la marca, los ajustes ni
                el equipo.
              </p>
              <InviteForm slug={slug} />
            </>
          ) : (
            <p>
              Ahora trabajas por tu cuenta. Para invitar, elige «Tengo un
              equipo» en{" "}
              <Link href={`/panel/${slug}/ajustes`}>Marca y ajustes</Link>.
            </p>
          )}

          {invitations.length > 0 && (
            <>
              <h3 className={team.subtitle}>Pendientes de aceptar</h3>
              <ul className={team.list} aria-label="Invitaciones">
                {invitations.map(({ id, email, expiresAt }) => (
                  <li key={id}>
                    <div className={team.person}>
                      <strong>{email}</strong>
                      <span>Caduca el {dates.format(expiresAt)}</span>
                    </div>
                    <form action={revokeInvitationAction.bind(null, slug, id)}>
                      <button type="submit" className={team.revoke}>
                        Revocar
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
