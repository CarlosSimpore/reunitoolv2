import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { app } from "../server";

let server: http.Server;
let base: string;
test.before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
test.after(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});
async function register(suffix: string, structure?: string) {
  const response = await fetch(`${base}/api/auth/register-org`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      org_nom: `Organisation ${suffix}`,
      org_sigle: suffix,
      nom: "Admin",
      prenom: "Test",
      email: `${suffix}@setup.invalid`,
      password: "Setup2026Password!",
      structure_nom: structure,
    }),
  });
  assert.equal(response.status, 201);
  return {
    cookie: response.headers.get("set-cookie")!.split(";")[0],
    data: await response.json(),
  };
}
test("Organisation sans structure renseignée : aucun cabinet fictif créé", async () => {
  const { cookie, data } = await register("nostructure");
  assert.equal(data.structure, null);
  assert.equal(data.user.structure_id, null);
  const response = await fetch(`${base}/api/structures`, {
    headers: { cookie },
  });
  assert.deepEqual((await response.json()).structures, []);
});
test("Création utilisateur : refus d’une structure étrangère ou inactive", async () => {
  const own = await register("owner");
  const other = await register("foreign", "Direction étrangère");
  const create = (structure_id: string) =>
    fetch(`${base}/api/users`, {
      method: "POST",
      headers: { cookie: own.cookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        nom: "Agent",
        prenom: "Test",
        email: "agent@setup.invalid",
        password: "Setup2026Password!",
        role: "agent",
        structure_id,
      }),
    });
  assert.equal((await create(other.data.structure.id)).status, 400);
  const added = await fetch(`${base}/api/structures`, {
    method: "POST",
    headers: { cookie: own.cookie, "Content-Type": "application/json" },
    body: JSON.stringify({ nom: "Ancienne direction" }),
  });
  const { structure } = await added.json();
  await fetch(`${base}/api/structures/${structure.id}`, {
    method: "PATCH",
    headers: { cookie: own.cookie, "Content-Type": "application/json" },
    body: JSON.stringify({ actif: false }),
  });
  assert.equal((await create(structure.id)).status, 400);
  const users = await fetch(`${base}/api/users`, {
    headers: { cookie: own.cookie },
  });
  assert.equal((await users.json()).users.length, 1);
});
test("Modèle PDF : fichier conservé et téléchargé avec son format réel", async () => {
  const { cookie } = await register("pdfmodel");
  const content = "%PDF-1.4\nReference de presentation";
  const form = new FormData();
  form.set("nom", "Présentation du compte rendu");
  form.set("document_type", "REUNION_STANDARD");
  form.set(
    "file",
    new Blob([content], { type: "application/pdf" }),
    "reference.pdf",
  );
  const created = await fetch(`${base}/api/templates`, {
    method: "POST",
    headers: { cookie },
    body: form,
  });
  assert.equal(created.status, 201);
  const { template } = await created.json();
  const downloaded = await fetch(
    `${base}/api/templates/${template.id}/download`,
    { headers: { cookie } },
  );
  assert.equal(downloaded.status, 200);
  assert.match(downloaded.headers.get("content-disposition")!, /\.pdf/);
  assert.match(downloaded.headers.get("content-type")!, /application\/pdf/);
  assert.equal(await downloaded.text(), content);
});
test("Un directeur ne peut pas créer un super administrateur ni un rôle inconnu", async () => {
  const { cookie } = await register("roles");
  const create = (role: string) =>
    fetch(`${base}/api/users`, {
      method: "POST",
      headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        nom: "Agent",
        prenom: "Test",
        email: "roles-agent@setup.invalid",
        password: "Setup2026Password!",
        role,
      }),
    });
  assert.equal((await create("super_admin")).status, 403);
  assert.equal((await create("invented")).status, 400);
});
test("Le modèle choisi pour une séance doit être actif et appartenir à son organisation", async () => {
  const owner = await register("modelowner");
  const other = await register("modelother");
  const model = await fetch(`${base}/api/templates`, {
    method: "POST",
    headers: { cookie: other.cookie, "Content-Type": "application/json" },
    body: JSON.stringify({
      nom: "Modèle privé",
      contenu_markdown: "# Compte rendu",
    }),
  });
  const { template } = await model.json();
  const post = (cookie: string) =>
    fetch(`${base}/api/meetings/process`, {
      method: "POST",
      headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Réunion modèle",
        source: "manual_import",
        platform: "other",
        transcription: "Une décision.",
        document_template_id: template.id,
      }),
    });
  assert.equal((await post(owner.cookie)).status, 400);
  const accepted = await post(other.cookie);
  assert.equal(accepted.status, 200);
  const created = await accepted.json();
  const detail = await fetch(`${base}/api/meetings/${created.session_id}`, {
    headers: { cookie: other.cookie },
  });
  assert.equal((await detail.json()).template.id, template.id);
  await fetch(`${base}/api/templates/${template.id}`, {
    method: "PATCH",
    headers: { cookie: other.cookie, "Content-Type": "application/json" },
    body: JSON.stringify({ active: false }),
  });
  assert.equal((await post(other.cookie)).status, 400);
});
