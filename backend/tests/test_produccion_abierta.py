"""Producción abierta usa el catálogo autorizado sin mezclar datos del plan."""
import copy
import unittest
from uuid import uuid4

from activation_drafting import production_scope, operational_context
from communication_design import open_instruction_context
from content_studio import studio_context


class ProductionScopeTest(unittest.TestCase):
    def setUp(self):
        self.key = uuid4()
        self.item = {"id": str(self.key), "name": "Producir", "openKind": "learning",
                     "audienceIds": ["a"], "learningDesign": {"topic": "Escucha"}}
        self.state = {"actions": [{"name": "Otra acción"}], "openProductionsV1": [self.item],
                      "audiences": [{"id": "a", "name": "Equipo"}],
                      "audiencePeople": [{"id": "x", "name": "Nombre privado"}]}

    def test_scoped_studio(self):
        before = copy.deepcopy(self.state)
        state, index = production_scope(self.state, None, self.key, "learning")
        ctx = studio_context(state, index, str(self.key), "Producir", "podcast", "")
        self.assertIn("Escucha", str(ctx))
        self.assertNotIn("Otra acción", str(ctx))
        self.assertNotIn("Nombre privado", str(ctx))
        self.assertIn("Equipo", str(open_instruction_context(state, "", "Escucha", [])))
        self.assertEqual(before, self.state)
        self.assertEqual(production_scope(self.state, 0, None, "comunicacion"), (self.state, 0))

    def test_missing_foreign_or_ambiguous_origin(self):
        for index, key, kind in [(0, self.key, "learning"), (None, uuid4(), "learning"),
                                 (None, self.key, "comunicacion"), (None, None, "learning")]:
            with self.assertRaises(ValueError):
                production_scope(self.state, index, key, kind)
        self.state["openProductionsV1"].append(self.item)
        with self.assertRaises(ValueError):
            production_scope(self.state, None, self.key, "learning")

    def test_recognition_does_not_share_people(self):
        self.item.update(openKind="reconocimiento", recognizedPersonIds=["x"],
                         activationSequence=[{"id": "draft1", "status": "draft", "kind": "reconocimiento"}])
        state, index = production_scope(self.state, None, self.key, "reconocimiento")
        ctx = operational_context(state, index, "draft1", "reconocimiento", {})
        self.assertNotIn("Nombre privado", str(ctx))
        self.assertNotIn("recognizedPersonIds", str(ctx))
        with self.assertRaises(ValueError):
            operational_context(state, index, "draft1", "comunicacion", {})
