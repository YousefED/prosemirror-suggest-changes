/* eslint-disable @typescript-eslint/restrict-template-expressions */
/* eslint-disable @typescript-eslint/no-non-null-assertion */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */

import { Schema } from "prosemirror-model";
import { EditorState, TextSelection } from "prosemirror-state";
import { builders, eq } from "prosemirror-test-builder";
import { ReplaceAroundStep, findWrapping } from "prosemirror-transform";
import { assert, describe, it } from "vitest";

import { revertSuggestions } from "../commands.js";
import { suggestReplaceAroundStep } from "../replaceAroundStep.js";
import { addSuggestionMarks } from "../schema.js";

import { type TaggedNode, testBuilders } from "../testing/testBuilders.js";

describe("ReplaceAroundStep", () => {
  it("should handle setNodeMarkup", () => {
    const doc = testBuilders.doc(
      testBuilders.paragraph("first paragraph"),
      testBuilders.paragraph("second paragraph"),
    ) as TaggedNode;

    const editorState = EditorState.create({
      doc,
      selection: TextSelection.atStart(doc),
    });

    const originalTransaction = editorState.tr;

    const pos = originalTransaction.doc.children[0]!.nodeSize;

    originalTransaction.setNodeMarkup(pos, testBuilders.schema.nodes.heading, {
      level: 2,
    });

    const step = originalTransaction.steps[0];
    assert(
      step instanceof ReplaceAroundStep,
      "Could not create test ReplaceAroundStep",
    );

    const trackedTransaction = editorState.tr;
    suggestReplaceAroundStep(trackedTransaction, editorState, doc, step, [], 1);

    const trackedState = editorState.apply(trackedTransaction);

    const expected = testBuilders.doc(
      testBuilders.paragraph("first paragraph"),
      testBuilders.modification(
        {
          id: 1,
          type: "attr",
          attrName: "level",
          // A paragraph has no level.
          previousValue: null,
          newValue: 2,
        },
        testBuilders.modification(
          {
            id: 1,
            type: "nodeType",
            previousValue: "paragraph",
            newValue: "heading",
          },
          testBuilders.heading({ level: 2 }, "second paragraph"),
        ),
      ),
    );

    assert(
      eq(trackedState.doc, expected),
      `Expected ${trackedState.doc} to match ${expected}`,
    );
  });

  describe("remove node marks via setNodeMarkup", () => {
    // These tests are copied from RemoveNodeMarkStep test,
    // but modified to use setNodeMarkup
    it("should add a modification mark", () => {
      const doc = testBuilders.doc(
        testBuilders.difficulty(
          { level: "beginner" },
          testBuilders.paragraph("first paragraph"),
        ),
        testBuilders.paragraph("second paragraph"),
      ) as TaggedNode;

      const editorState = EditorState.create({
        doc,
        selection: TextSelection.atStart(doc),
      });

      const originalTransaction = editorState.tr;

      originalTransaction.setNodeMarkup(0, undefined, undefined, []);

      const step = originalTransaction.steps[0];
      assert(
        step instanceof ReplaceAroundStep,
        "Could not create test RemoveNodeMark",
      );

      const trackedTransaction = editorState.tr;
      suggestReplaceAroundStep(
        trackedTransaction,
        editorState,
        doc,
        step,
        [],
        1,
      );

      const trackedState = editorState.apply(trackedTransaction);

      const expected = testBuilders.doc(
        testBuilders.modification(
          {
            id: 1,
            type: "mark",
            previousValue: doc.children[0]!.marks[0]!.toJSON(),
            newValue: null,
          },
          testBuilders.paragraph("first paragraph"),
        ),
        testBuilders.paragraph("second paragraph"),
      );

      assert(
        eq(trackedState.doc, expected),
        `Expected ${trackedState.doc} to match ${expected}`,
      );
    });

    it("should remove already-modified marks", () => {
      const doc = testBuilders.doc(
        testBuilders.modification(
          {
            id: 1,
            type: "mark",
            previousValue: null,
            newValue: testBuilders.schema.marks.difficulty
              .create({
                level: "beginner",
              })
              .toJSON(),
          },
          testBuilders.difficulty(
            { level: "beginner" },
            testBuilders.paragraph("first paragraph"),
          ),
        ),
        testBuilders.paragraph("second paragraph"),
      ) as TaggedNode;

      const editorState = EditorState.create({
        doc,
        selection: TextSelection.atStart(doc),
      });

      const originalTransaction = editorState.tr;

      originalTransaction.setNodeMarkup(0, undefined, undefined, []);

      const step = originalTransaction.steps[0];
      assert(
        step instanceof ReplaceAroundStep,
        "Could not create test RemoveNodeMark",
      );

      const trackedTransaction = editorState.tr;
      suggestReplaceAroundStep(
        trackedTransaction,
        editorState,
        doc,
        step,
        [],
        1,
      );

      const trackedState = editorState.apply(trackedTransaction);

      const expected = testBuilders.doc(
        testBuilders.paragraph("first paragraph"),
        testBuilders.paragraph("second paragraph"),
      );

      assert(
        eq(trackedState.doc, expected),
        `Expected ${trackedState.doc} to match ${expected}`,
      );
    });
  });

  describe("add node marks via setNodeMarkup", () => {
    // These tests are copied from AddNodeMarkStep test,
    // but modified to use setNodeMarkup
    it("should add a modification mark", () => {
      const doc = testBuilders.doc(
        testBuilders.paragraph("first paragraph"),
        testBuilders.paragraph("second paragraph"),
      ) as TaggedNode;

      const editorState = EditorState.create({
        doc,
        selection: TextSelection.atStart(doc),
      });

      const originalTransaction = editorState.tr;

      const markToAdd = testBuilders.schema.marks.difficulty.create({
        level: "beginner",
      });
      originalTransaction.setNodeMarkup(0, undefined, undefined, [markToAdd]);
      const step = originalTransaction.steps[0];
      assert(
        step instanceof ReplaceAroundStep,
        "Could not create test setNodeMarkup",
      );

      const trackedTransaction = editorState.tr;
      suggestReplaceAroundStep(
        trackedTransaction,
        editorState,
        doc,
        step,
        [],
        1,
      );

      const trackedState = editorState.apply(trackedTransaction);

      const expected = testBuilders.doc(
        testBuilders.modification(
          {
            id: 1,
            type: "mark",
            previousValue: null,
            newValue: markToAdd.toJSON(),
          },
          testBuilders.difficulty(
            { level: "beginner" },
            testBuilders.paragraph("first paragraph"),
          ),
        ),
        testBuilders.paragraph("second paragraph"),
      );

      assert(
        eq(trackedState.doc, expected),
        `Expected ${trackedState.doc} to match ${expected}`,
      );
    });

    it("should replace incompatible marks", () => {
      const doc = testBuilders.doc(
        testBuilders.difficulty(
          { level: "beginner" },
          testBuilders.paragraph("first paragraph"),
        ),
        testBuilders.paragraph("second paragraph"),
      ) as TaggedNode;

      const editorState = EditorState.create({
        doc,
        selection: TextSelection.atStart(doc),
      });

      const originalTransaction = editorState.tr;

      const markToAdd = testBuilders.schema.marks.difficulty.create({
        level: "advanced",
      });

      originalTransaction.setNodeMarkup(0, undefined, undefined, [markToAdd]);
      const step = originalTransaction.steps[0];
      assert(
        step instanceof ReplaceAroundStep,
        "Could not create test AddNodeMarkStep",
      );

      const trackedTransaction = editorState.tr;
      suggestReplaceAroundStep(
        trackedTransaction,
        editorState,
        doc,
        step,
        [],
        1,
      );

      const trackedState = editorState.apply(trackedTransaction);

      const expected = testBuilders.doc(
        testBuilders.modification(
          {
            id: 1,
            type: "mark",
            previousValue: testBuilders.schema.marks.difficulty
              .create({ level: "beginner" })
              .toJSON(),
            newValue: markToAdd.toJSON(),
          },
          testBuilders.difficulty(
            { level: "advanced" },
            testBuilders.paragraph("first paragraph"),
          ),
        ),
        testBuilders.paragraph("second paragraph"),
      );

      assert(
        eq(trackedState.doc, expected),
        `Expected ${trackedState.doc} to match ${expected}`,
      );
    });
  });

  it("should treat a replace around as a standard replace", () => {
    const doc = testBuilders.doc(
      testBuilders.paragraph("<a>first paragraph<b>"),
      testBuilders.paragraph("second paragraph"),
    ) as TaggedNode;

    const editorState = EditorState.create({
      doc,
      selection: TextSelection.near(doc.resolve(doc.tag["a"]!)),
    });

    const originalTransaction = editorState.tr;

    const range = doc
      .resolve(doc.tag["a"]!)
      .blockRange(doc.resolve(doc.tag["b"]!))!;
    originalTransaction.wrap(
      range,
      findWrapping(range, testBuilders.schema.nodes.orderedList)!,
    );
    const step = originalTransaction.steps[0];
    assert(
      step instanceof ReplaceAroundStep,
      "Could not create test ReplaceAroundStep",
    );

    const trackedTransaction = editorState.tr;
    suggestReplaceAroundStep(trackedTransaction, editorState, doc, step, [], 1);

    const trackedState = editorState.apply(trackedTransaction);

    const expected = testBuilders.doc(
      testBuilders.deletion(
        { id: 1 },
        testBuilders.paragraph("first paragraph"),
      ),
      testBuilders.insertion(
        { id: 1 },
        testBuilders.orderedList(
          testBuilders.listItem(testBuilders.paragraph("first paragraph")),
        ),
      ),
      testBuilders.paragraph("second paragraph"),
    );

    assert(
      eq(trackedState.doc, expected),
      `Expected ${trackedState.doc} to match ${expected}`,
    );
  });

  it("should apply tracked changes to the replaced content", () => {
    const doc = testBuilders.doc(
      testBuilders.paragraph(
        "<a>fir",
        testBuilders.deletion({ id: 1 }, "st"),
        testBuilders.insertion({ id: 1 }, "e"),
        " paragraph<b>",
      ),
      testBuilders.paragraph("second paragraph"),
    ) as TaggedNode;

    const editorState = EditorState.create({
      doc,
      selection: TextSelection.near(doc.resolve(doc.tag["a"]!)),
    });

    const originalTransaction = editorState.tr;

    const range = doc
      .resolve(doc.tag["a"]!)
      .blockRange(doc.resolve(doc.tag["b"]!))!;
    originalTransaction.wrap(
      range,
      findWrapping(range, testBuilders.schema.nodes.orderedList)!,
    );
    const step = originalTransaction.steps[0];
    assert(
      step instanceof ReplaceAroundStep,
      "Could not create test ReplaceAroundStep",
    );

    const trackedTransaction = editorState.tr;
    suggestReplaceAroundStep(trackedTransaction, editorState, doc, step, [], 1);

    const trackedState = editorState.apply(trackedTransaction);

    const expected = testBuilders.doc(
      testBuilders.deletion(
        { id: 1 },
        testBuilders.paragraph(
          "<a>fir",
          testBuilders.deletion({ id: 1 }, "st"),
          " paragraph<b>",
        ),
      ),
      testBuilders.insertion(
        { id: 1 },
        testBuilders.orderedList(
          testBuilders.listItem(testBuilders.paragraph("fire paragraph")),
        ),
      ),
      testBuilders.paragraph("second paragraph"),
    );

    assert(
      eq(trackedState.doc, expected),
      `Expected ${trackedState.doc} to match ${expected}`,
    );
  });

  describe("change the node type and attrs via setNodeMarkup", () => {
    // paragraph and heading share the align attr. indent is only an
    // attr of paragraph, level is only an attr of heading.
    const schemaWithAlign = new Schema({
      nodes: {
        doc: {
          content: "block+",
          marks: "insertion deletion modification blockBoundarySuggestion",
        },
        paragraph: {
          content: "inline*",
          group: "block",
          attrs: { align: { default: "left" }, indent: { default: 0 } },
        },
        heading: {
          content: "inline*",
          group: "block",
          attrs: { level: { default: 1 }, align: { default: "left" } },
        },
        text: { group: "inline" },
      },
      marks: addSuggestionMarks({}),
    });
    const customBuilders = builders(schemaWithAlign);

    function suggestSetNodeMarkup(
      doc: TaggedNode,
      attrs: Record<string, unknown> | null,
    ) {
      const editorState = EditorState.create({
        doc,
        selection: TextSelection.atStart(doc),
      });

      const originalTransaction = editorState.tr;
      originalTransaction.setNodeMarkup(
        0,
        schemaWithAlign.nodes.heading,
        attrs,
      );

      const step = originalTransaction.steps[0];
      assert(
        step instanceof ReplaceAroundStep,
        "Could not create test ReplaceAroundStep",
      );

      const trackedTransaction = editorState.tr;
      suggestReplaceAroundStep(
        trackedTransaction,
        editorState,
        doc,
        step,
        [],
        1,
      );

      return editorState.apply(trackedTransaction);
    }

    it("should keep the attrs that the new type also has", () => {
      const doc = customBuilders.doc(
        customBuilders.paragraph({ align: "center" }, "first paragraph"),
      ) as TaggedNode;

      const trackedState = suggestSetNodeMarkup(doc, {
        level: 2,
        align: "center",
      });

      const expected = customBuilders.doc(
        customBuilders.modification(
          {
            id: 1,
            type: "attr",
            attrName: "indent",
            previousValue: 0,
            newValue: null,
          },
          customBuilders.modification(
            {
              id: 1,
              type: "attr",
              attrName: "level",
              previousValue: null,
              newValue: 2,
            },
            customBuilders.modification(
              {
                id: 1,
                type: "nodeType",
                previousValue: "paragraph",
                newValue: "heading",
              },
              customBuilders.heading(
                { level: 2, align: "center" },
                "first paragraph",
              ),
            ),
          ),
        ),
      );

      assert(
        eq(trackedState.doc, expected),
        `Expected ${trackedState.doc} to match ${expected}`,
      );
    });

    it("should track the previous value of each changed attr", () => {
      const doc = customBuilders.doc(
        customBuilders.paragraph(
          { align: "center", indent: 2 },
          "first paragraph",
        ),
      ) as TaggedNode;

      const trackedState = suggestSetNodeMarkup(doc, null);

      const expected = customBuilders.doc(
        customBuilders.modification(
          {
            id: 1,
            type: "attr",
            attrName: "indent",
            previousValue: 2,
            newValue: null,
          },
          customBuilders.modification(
            {
              id: 1,
              type: "attr",
              attrName: "align",
              previousValue: "center",
              newValue: "left",
            },
            customBuilders.modification(
              {
                id: 1,
                type: "attr",
                attrName: "level",
                previousValue: null,
                newValue: 1,
              },
              customBuilders.modification(
                {
                  id: 1,
                  type: "nodeType",
                  previousValue: "paragraph",
                  newValue: "heading",
                },
                customBuilders.heading(
                  { level: 1, align: "left" },
                  "first paragraph",
                ),
              ),
            ),
          ),
        ),
      );

      assert(
        eq(trackedState.doc, expected),
        `Expected ${trackedState.doc} to match ${expected}`,
      );
    });

    it("should give back the node when the change is reverted", async () => {
      const doc = customBuilders.doc(
        customBuilders.paragraph(
          { align: "center", indent: 2 },
          "first paragraph",
        ),
      ) as TaggedNode;

      const trackedState = suggestSetNodeMarkup(doc, null);

      const newState = await new Promise<EditorState>((resolve) => {
        revertSuggestions(trackedState, (tr) => {
          resolve(trackedState.apply(tr));
        });
      });

      assert(eq(newState.doc, doc), `Expected ${newState.doc} to match ${doc}`);
    });
  });
});
