// Runs a sound file through one of the plugins, faster than real time and without a window.
//
//   render in.wav out.wav settings.txt
//
// It links the plugin's own code, so what comes out is what the plugin does in a DAW. settings.txt has one line each:
//
//   threshold=-24          a parameter by its id, in the units the plugin uses
//   note=0.5,1.2,57,0.8    a MIDI note: start and length in seconds, number, velocity
//   passes=2               play the input this often and keep the last pass, so that a loop has no seam
//   length=8               seconds of silence as the input, instead of in.wav (write - for its name)
//   tempo=120   block=512   rate=48000   (the rate of in.wav wins)
//
// The plugin's latency is taken out. A line of JSON on stdout has the latency, the speed, and every
// setting that is not at its default, with the text that the plugin itself shows for it.
#include <juce_audio_formats/juce_audio_formats.h>
#include <juce_audio_processors/juce_audio_processors.h>
#include <iostream>
#include <map>

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter();

namespace
{
using namespace juce;

struct Note { double start, length; int number; float velocity; };

struct Transport : AudioPlayHead
{
    double tempo = 120.0, rate = 48000.0;
    int64 position = 0;

    Optional<PositionInfo> getPosition() const override
    {
        PositionInfo info;
        const auto seconds = (double) position / rate;
        info.setBpm (tempo);
        info.setTimeSignature (TimeSignature { 4, 4 });
        info.setTimeInSamples (position);
        info.setTimeInSeconds (seconds);
        info.setPpqPosition (seconds * tempo / 60.0);
        info.setPpqPositionOfLastBarStart (std::floor (seconds * tempo / 240.0) * 4.0);
        info.setIsPlaying (true);
        return info;
    }
};

int fail (const String& why)
{
    std::cerr << why << std::endl;
    return 1;
}

int render (const File& in, const File& out, const File& settingsFile, bool hasInput)
{
    std::map<String, String> settings;
    std::vector<Note> notes;

    for (const auto& line : StringArray::fromLines (settingsFile.loadFileAsString()))
    {
        const auto key = line.upToFirstOccurrenceOf ("=", false, false).trim(), value = line.fromFirstOccurrenceOf ("=", false, false).trim();
        if (key.isEmpty() || value.isEmpty() || key.startsWith ("#"))
            continue;
        if (key == "note")
        {
            const auto n = StringArray::fromTokens (value, ",", "");
            notes.push_back ({ n[0].getDoubleValue(), n[1].getDoubleValue(), n[2].getIntValue(), n[3].getFloatValue() });
        }
        else
            settings[key] = value;
    }

    const auto take = [&settings] (const char* key, double fallback)
    {
        const auto found = settings.find (key);
        if (found == settings.end())
            return fallback;
        const auto value = found->second.getDoubleValue();
        settings.erase (found);
        return value;
    };

    const auto passes = jmax (1, (int) take ("passes", 1)), block = (int) take ("block", 512);
    const auto seconds = take ("length", 8.0);
    Transport transport;
    transport.tempo = take ("tempo", 120.0);
    transport.rate = take ("rate", 48000.0);

    AudioBuffer<float> source;
    if (hasInput)
    {
        WavAudioFormat wav;
        std::unique_ptr<AudioFormatReader> reader (wav.createReaderFor (in.createInputStream().release(), true));
        if (reader == nullptr)
            return fail ("cannot read " + in.getFullPathName());
        source.setSize (2, (int) reader->lengthInSamples);
        reader->read (&source, 0, source.getNumSamples(), 0, true, true);
        transport.rate = reader->sampleRate;
    }
    else
    {
        source.setSize (2, (int) (seconds * transport.rate));
        source.clear();
    }

    std::unique_ptr<AudioProcessor> plugin (createPluginFilter());
    plugin->setNonRealtime (true);
    plugin->setPlayHead (&transport);

    DynamicObject::Ptr shown = new DynamicObject();
    for (auto* parameter : plugin->getParameters())
        if (auto* ranged = dynamic_cast<RangedAudioParameter*> (parameter))
        {
            const auto wanted = settings.find (ranged->paramID);
            if (wanted != settings.end())
            {
                ranged->setValueNotifyingHost (ranged->convertTo0to1 (wanted->second.getFloatValue()));
                settings.erase (wanted);
            }
            if (std::abs (ranged->getValue() - ranged->getDefaultValue()) > 1.0e-5f)
                shown->setProperty (ranged->paramID, Array<var> { ranged->getName (60), (ranged->getCurrentValueAsText() + " " + ranged->getLabel()).trim(), ranged->convertFrom0to1 (ranged->getValue()) });
        }
    if (! settings.empty())
    {
        String known;
        for (auto* parameter : plugin->getParameters())
            if (auto* ranged = dynamic_cast<RangedAudioParameter*> (parameter))
                known << newLine << ranged->paramID << " = " << ranged->convertFrom0to1 (ranged->getDefaultValue()) << "   " << ranged->getName (60) << ", "
                      << ranged->getNormalisableRange().start << " to " << ranged->getNormalisableRange().end << ", default " << ranged->getCurrentValueAsText();
        return fail ("no parameter called " + settings.begin()->first + ". There are:" + known);
    }

    plugin->setRateAndBufferSizeDetails (transport.rate, block);
    plugin->prepareToPlay (transport.rate, block);

    const auto length = source.getNumSamples(), channels = jmax (2, plugin->getTotalNumInputChannels(), plugin->getTotalNumOutputChannels());
    const auto lead = (int) transport.rate; // a second of silence, for settings that glide to their value
    AudioBuffer<float> result (2, length), buffer (channels, block);
    result.clear();

    int latency = plugin->getLatencySamples();
    const auto total = (int64) lead + (int64) length * passes + jmax (0, latency) + block;
    const auto began = Time::getMillisecondCounterHiRes();

    for (int64 at = 0; at < total; at += block)
    {
        buffer.clear();
        MidiBuffer midi;
        for (int i = 0; i < block; ++i)
        {
            const auto p = at + i - lead;
            if (p < 0 || p >= (int64) length * passes)
                continue;
            const auto s = (int) (p % length);
            if (plugin->getTotalNumInputChannels() > 0)
                for (int c = 0; c < 2; ++c)
                    buffer.setSample (c, i, source.getSample (c, s));
            for (const auto& note : notes)
            {
                if (s == roundToInt (note.start * transport.rate))
                    midi.addEvent (MidiMessage::noteOn (1, note.number, note.velocity), i);
                if (s == roundToInt ((note.start + note.length) * transport.rate) % length)
                    midi.addEvent (MidiMessage::noteOff (1, note.number), i);
            }
        }

        transport.position = jmax ((int64) 0, at - lead);
        {
            const ScopedLock lock (plugin->getCallbackLock());
            plugin->processBlock (buffer, midi);
        }

        latency = plugin->getLatencySamples();
        for (int i = 0; i < block; ++i)
        {
            const auto p = at + i - lead - latency - (int64) length * (passes - 1);
            if (p >= 0 && p < length)
                for (int c = 0; c < 2; ++c)
                    result.setSample (c, (int) p, buffer.getSample (jmin (c, plugin->getTotalNumOutputChannels() - 1), i));
        }
    }

    const auto took = (Time::getMillisecondCounterHiRes() - began) / 1000.0;
    plugin->releaseResources();

    out.deleteFile();
    WavAudioFormat wav;
    std::unique_ptr<AudioFormatWriter> writer (wav.createWriterFor (out.createOutputStream().release(), transport.rate, 2, 32, {}, 0));
    if (writer == nullptr || ! writer->writeFromAudioSampleBuffer (result, 0, length))
        return fail ("cannot write " + out.getFullPathName());

    DynamicObject::Ptr report = new DynamicObject();
    report->setProperty ("plugin", plugin->getName());
    report->setProperty ("latency", latency);
    report->setProperty ("rate", transport.rate);
    report->setProperty ("speed", (double) total / transport.rate / took);
    report->setProperty ("settings", var (shown.get()));
    std::cout << JSON::toString (var (report.get()), true) << std::endl;
    return 0;
}

struct Later : Timer
{
    std::function<void()> work;
    void timerCallback() override { stopTimer(); work(); MessageManager::getInstance()->stopDispatchLoop(); }
};
} // namespace

int main (int argc, char** argv)
{
    if (argc != 4)
        return fail ("render in.wav out.wav settings.txt");

    JUCEApplicationBase::createInstance = []() -> JUCEApplicationBase* { return nullptr; };
    ScopedJuceInitialiser_GUI juce;
    const auto here = File::getCurrentWorkingDirectory();
    const String input (argv[1]);

    int code = 1;
    Later later;
    later.work = [&] { code = render (here.getChildFile (input), here.getChildFile (argv[2]), here.getChildFile (argv[3]), input != "-"); };
    later.startTimer (20);
    MessageManager::getInstance()->runDispatchLoop();
    return code;
}
