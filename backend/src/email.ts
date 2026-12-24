/** The address the API uses to send email. It only exists inside the container, which hands the request to this Worker. */
export const EMAIL_HOST = "email.internal";

type Message = { to: string; subject: string; text: string };

/** Sends each message and answers with the addresses that were accepted. */
export async function sendEmails(request: Request, sender: SendEmail): Promise<Response> {
  const messages = (await request.json()) as Message[];
  const sent: string[] = [];
  for (let i = 0; i < messages.length; i += 10) {
    await Promise.all(
      messages.slice(i, i + 10).map(async ({ to, subject, text }) => {
        try {
          await sender.send({ from: { email: "no-reply@edlumio.com", name: "Edlumio" }, to, subject, text });
          sent.push(to);
        } catch (error) {
          console.error("An email wasn't sent:", (error as { code?: string }).code ?? error);
        }
      }),
    );
  }
  return Response.json({ sent });
}
