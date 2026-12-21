import { describe, expect, test } from "bun:test";
import { renderEmailJob } from "./email";

describe("queued email rendering", () => {
  test("escapes provider-supplied names and rejection reasons", () => {
    const result = renderEmailJob({
      type: "technician-rejected",
      to: "tech@example.com",
      firstName: "<script>alert(1)</script>",
      reason: "Missing <front> image",
    });

    expect(result.html).not.toContain("<script>");
    expect(result.html).toContain("&lt;script&gt;");
    expect(result.html).toContain("Missing &lt;front&gt; image");
  });

  test("renders the verification link as the call to action", () => {
    const result = renderEmailJob({
      type: "email-verification",
      to: "user@example.com",
      verificationLink: "https://handigo.test/verify?token=abc&role=user",
    });

    expect(result.subject).toBe("Verify your email");
    expect(result.html).toContain(
      "https://handigo.test/verify?token=abc&amp;role=user",
    );
  });
});
