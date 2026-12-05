import html2canvas from "html2canvas";

const imageTypes = {
  jpeg: "image/jpeg",
  png: "image/png",
};

export async function renderFormImage(element, format) {
  const type = imageTypes[format];
  if (!element || !type) {
    throw new Error("Format gambar tidak valid atau form tidak tersedia.");
  }

  await Promise.all(Array.from(element.querySelectorAll("img"), image => image.decode()));
  const bounds = element.getBoundingClientRect();
  const canvas = await html2canvas(element, {
    backgroundColor: "#ffffff",
    scale: 2,
    useCORS: true,
    windowWidth: Math.ceil(bounds.width),
  });
  if (!canvas.width || !canvas.height) {
    throw new Error("Form tidak berhasil dirender sebagai gambar. Silakan coba kembali.");
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => {
        if (blob) resolve(blob);
        else reject(new Error("Gambar tidak berhasil dibuat. Silakan coba kembali."));
      },
      type,
      format === "jpeg" ? 0.9 : undefined,
    );
  });
}
