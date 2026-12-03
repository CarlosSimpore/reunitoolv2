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
test("Les modèles ministériels sont provisionnés par défaut et restent isolés par organisation", async () => {
  const { cookie } = await register("ministry-defaults");
  const response = await fetch(`${base}/api/templates`, { headers: { cookie } });
  assert.equal(response.status, 200);
  const templates = (await response.json()).templates;
  assert.equal(templates.length, 3);
  assert.deepEqual(
    templates.map((template: any) => template.document_type).sort(),
    ["CASEM_SOLENNEL", "RAPPORT_AMENDEMENTS", "REUNION_STANDARD"],
  );
  assert.ok(templates.every((template: any) => template.is_default));
  assert.ok(templates.every((template: any) => template.mime_type === "text/markdown"));
  for (const template of templates) {
    const downloaded = await fetch(`${base}/api/templates/${template.id}/download`, { headers: { cookie } });
    assert.equal(downloaded.status, 200);
    assert.match(await downloaded.text(), /^#/);
  }
  const repeated = await fetch(`${base}/api/templates`, { headers: { cookie } });
  assert.equal((await repeated.json()).templates.length, 3);
});
test("Gestion d’un modèle : modification, nouvelle référence, suppression et isolation organisationnelle", async () => {
  const owner = await register("template-lifecycle-owner");
  const other = await register("template-lifecycle-other");
  const createdResponse = await fetch(`${base}/api/templates`, {
    method: "POST",
    headers: { cookie: owner.cookie, "Content-Type": "application/json" },
    body: JSON.stringify({
      nom: "Modèle initial",
      contenu_markdown: "Contexte\nDécisions",
    }),
  });
  assert.equal(createdResponse.status, 201);
  const { template: created } = await createdResponse.json();

  const updatedResponse = await fetch(`${base}/api/templates/${created.id}`, {
    method: "PATCH",
    headers: { cookie: owner.cookie, "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Modèle mis à jour", description: "Nouvelle structure" }),
  });
  assert.equal(updatedResponse.status, 200);
  const { template: updated } = await updatedResponse.json();
  assert.equal(updated.name, "Modèle mis à jour");
  assert.equal(updated.description, "Nouvelle structure");

  const clearDescription = await fetch(`${base}/api/templates/${created.id}`, {
    method: "PATCH",
    headers: { cookie: owner.cookie, "Content-Type": "application/json" },
    body: JSON.stringify({ description: "" }),
  });
  assert.equal(clearDescription.status, 200);
  const cleared = (await clearDescription.json()).template;
  assert.equal(cleared.description, "");
  assert.equal(cleared.version, 3);
  const updatedMarkdown = await fetch(`${base}/api/templates/${created.id}/download`, {
    headers: { cookie: owner.cookie },
  });
  assert.equal(updatedMarkdown.status, 200);
  assert.equal(await updatedMarkdown.text(), "");

  const versionForm = new FormData();
  versionForm.set("description", "Structure de référence Word/PDF");
  versionForm.set("file", new Blob(["%PDF-1.4\nVersion deux"], { type: "application/pdf" }), "reference.pdf");
  const versionResponse = await fetch(`${base}/api/templates/${created.id}`, {
    method: "PATCH", headers: { cookie: owner.cookie }, body: versionForm,
  });
  assert.equal(versionResponse.status, 200);
  const versioned = (await versionResponse.json()).template;
  assert.equal(versioned.version, 4);
  assert.equal(versioned.mime_type, "application/pdf");
  assert.equal(versioned.description, "Structure de référence Word/PDF");

  const invalidFileForm = new FormData();
  invalidFileForm.set("file", new Blob(["not a document"], { type: "text/plain" }), "notes.txt");
  const invalidUpload = await fetch(`${base}/api/templates/${created.id}`, {
    method: "PATCH", headers: { cookie: owner.cookie }, body: invalidFileForm,
  });
  assert.equal(invalidUpload.status, 400);

  const foreignDelete = await fetch(`${base}/api/templates/${created.id}`, {
    method: "DELETE", headers: { cookie: other.cookie },
  });
  assert.equal(foreignDelete.status, 404);
  const foreignList = await fetch(`${base}/api/templates`, { headers: { cookie: other.cookie } });
  const foreignTemplates = (await foreignList.json()).templates;
  assert.equal(foreignTemplates.length, 3);
  assert.ok(!foreignTemplates.some((template: any) => template.id === created.id));

  const ownList = await fetch(`${base}/api/templates`, { headers: { cookie: owner.cookie } });
  assert.equal((await ownList.json()).templates.length, 4);
  const deleted = await fetch(`${base}/api/templates/${created.id}`, {
    method: "DELETE", headers: { cookie: owner.cookie },
  });
  assert.equal(deleted.status, 200);
  assert.deepEqual(await deleted.json(), { success: true });
  const afterDelete = await fetch(`${base}/api/templates`, { headers: { cookie: owner.cookie } });
  assert.equal((await afterDelete.json()).templates.length, 3);
  const archivedList = await fetch(`${base}/api/templates?include_inactive=true`, { headers: { cookie: owner.cookie } });
  const archived = (await archivedList.json()).templates;
  assert.equal(archived.length, 4);
  assert.equal(archived.find((template: any) => template.id === created.id).active, false);
  const restored = await fetch(`${base}/api/templates/${created.id}`, {
    method: "PATCH",
    headers: { cookie: owner.cookie, "Content-Type": "application/json" },
    body: JSON.stringify({ active: true }),
  });
  assert.equal(restored.status, 200);
  assert.equal((await restored.json()).template.active, true);
  const restoredList = await fetch(`${base}/api/templates`, { headers: { cookie: owner.cookie } });
  assert.equal((await restoredList.json()).templates.length, 4);
  const reArchived = await fetch(`${base}/api/templates/${created.id}`, {
    method: "DELETE", headers: { cookie: owner.cookie },
  });
  assert.equal(reArchived.status, 200);
  const repeatedDelete = await fetch(`${base}/api/templates/${created.id}`, {
    method: "DELETE", headers: { cookie: owner.cookie },
  });
  assert.equal(repeatedDelete.status, 200);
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
