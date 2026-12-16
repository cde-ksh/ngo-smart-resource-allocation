import React from "react";
import { motion as Motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import PublicLayout from "./PublicLayout";

const LandingPage = () => {
  return (
    <PublicLayout>
      {({ openCampaignModal }) => (
        <section
          id="home"
          className="relative flex-1 flex flex-col items-center justify-center px-4 sm:px-8 py-16 text-center"
        >
          <Motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="relative z-10 max-w-3xl mx-auto space-y-7"
          >
            <h1 className="text-4xl sm:text-6xl font-fraunces leading-tight text-[#123B36]">
              Bridging Help to Where It&apos;s Needed{" "}
              <span className="text-[#800020]">Most.</span>
            </h1>

            <p className="text-base sm:text-lg text-[#3E615B] max-w-xl mx-auto">
              Madad connects verified NGOs, skilled volunteers, and live disaster
              requirements into one coordinated relief network.
            </p>

            <div className="pt-2">
              <Motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
                onClick={openCampaignModal}
                className="px-10 py-4 rounded-full bg-transparent hover:bg-white/15 backdrop-blur-xs border border-white/75 text-[#123B36] text-base sm:text-lg font-bold shadow-[0_14px_32px_rgba(18,59,54,0.22),inset_0_1px_1px_rgba(255,255,255,0.85)] hover:shadow-[0_18px_38px_rgba(18,59,54,0.28),inset_0_1px_1px_rgba(255,255,255,0.95)] transition inline-flex items-center gap-3 cursor-pointer"
              >
                <span>Join the campaign</span>
                <ArrowRight size={20} />
              </Motion.button>
            </div>
          </Motion.div>
        </section>
      )}
    </PublicLayout>
  );
};

export default LandingPage;
