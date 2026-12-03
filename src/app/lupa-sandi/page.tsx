import { FormLupaSandi } from "@/components/akun/form-lupa-sandi";
import { Kop } from "@/components/kop";
import { RangkaAkun } from "@/components/akun/rangka-akun";

export const metadata = { title: "Lupa kata sandi — Pilah Yuk" };

export default function LupaSandiPage() {
  return (
    <RangkaAkun>
      <Kop
        judul="Lupa kata sandi"
        keterangan="Atur ulang pakai kode WhatsApp"
        kembali="/masuk"
      />
      <main>
        <FormLupaSandi />
      </main>
    </RangkaAkun>
  );
}
