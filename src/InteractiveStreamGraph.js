import React, { Component } from "react";
import * as d3 from "d3";

class InteractiveStreamGraph extends Component {
  componentDidUpdate() {
    const chartData = this.props.csvData;

    console.log("Rendering chart with data:", chartData);

    if (!chartData || chartData.length === 0) return;

    const llmModels = ["GPT-4", "Gemini", "PaLM-2", "Claude", "LLaMA-3.1"];
    const colors = {
      "GPT-4": "#e41a1c",
      Gemini: "#377eb8",
      "PaLM-2": "#4daf4a",
      Claude: "#984ea3",
      "LLaMA-3.1": "#ff7f00",
    };

    const svgWidth = 600;
    const svgHeight = 500;
    const margin = { top: 40, right: 150, bottom: 40, left: 50 };
    const width = svgWidth - margin.left - margin.right;
    const height = svgHeight - margin.top - margin.bottom;

    const svg = d3.select(".svg_parent");
    svg.selectAll("*").remove();

    const main = svg
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const data = [...chartData].sort((a, b) => a.Date - b.Date);

    const xScale = d3
      .scaleTime()
      .domain(d3.extent(data, (d) => d.Date))
      .range([0, width]);

    const stack = d3
      .stack()
      .keys(llmModels)
      .order(d3.stackOrderNone)
      .offset(d3.stackOffsetWiggle);

    const stacked = stack(data);
    const yMin = d3.min(stacked, (layer) => d3.min(layer, (d) => d[0]));
    const yMax = d3.max(stacked, (layer) => d3.max(layer, (d) => d[1]));
    const yScale = d3.scaleLinear().domain([yMin, yMax]).range([height, 0]);

    const area = d3
      .area()
      .x((d) => xScale(d.data.Date))
      .y0((d) => yScale(d[0]))
      .y1((d) => yScale(d[1]))
      .curve(d3.curveBasis);

    main
      .append("g")
      .attr("transform", `translate(0,${height})`)
      .call(
        d3
          .axisBottom(xScale)
          .ticks(data.length)
          .tickFormat(d3.timeFormat("%b"))
      )
      .selectAll("text")
      .style("font-size", "10px")
      .attr("text-anchor", "middle");

    main.append("g").call(
      d3.axisLeft(yScale).ticks(5).tickSize(0).tickFormat(() => "")
    );

    const tooltipId = "stream-tooltip";
    let tooltip = d3.select(`#${tooltipId}`);

    if (tooltip.empty()) {
      tooltip = d3
        .select("body")
        .append("div")
        .attr("id", tooltipId)
        .style("position", "absolute")
        .style("pointer-events", "none")
        .style("background", "rgb(240, 240, 240)")
        .style("border", "1px solid #ccc")
        .style("border-radius", "4px")
        .style("padding", "8px")
        .style("font", "12px sans-serif")
        .style("opacity", 0)
    }

    if (tooltip.select("svg").empty()) {
      const miniSvg = tooltip
        .append("svg")
        .attr("width", 220)
        .attr("height", 160);

      const g = miniSvg.append("g")
        .attr("class", "mini-bar-chart")
        .attr("transform", "translate(35,20)");

      g.append("g").attr("class", "x-mini")
      g.append("g").attr("class", "y-mini")
    }

    const showTooltip = (model, event) => {
      const miniWidth = 220;
      const miniHeight = 160;
      const margin = { top: 20, right: 10, bottom: 40, left: 35 };

      const innerW = miniWidth - margin.left - margin.right;
      const innerH = miniHeight - margin.top - margin.bottom;

      const g = tooltip.select(".mini-bar-chart");

      const xMini = d3
        .scaleBand()
        .domain(data.map((d) => d.Date))
        .range([0, innerW])
        .padding(0.1);

      const yMini = d3
        .scaleLinear()
        .domain([0, d3.max(data, (d) => d[model] || 0)])
        .nice()
        .range([innerH, 0]);

      const miniBars = g.selectAll("rect")
        .data(data, d => d.Date);

      miniBars.enter()
        .append("rect")
        .attr("fill", colors[model])
        .attr("x", d => xMini(d.Date))
        .attr("y", d => yMini(d[model] || 0))
        .attr("width", xMini.bandwidth())
        .attr("height", d => innerH - yMini(d[model] || 0))
        .transition()
        .duration(300);

      miniBars
        .attr("x", d => xMini(d.Date))
        .attr("width", xMini.bandwidth())
        .attr("y", d => yMini(d[model] || 0))
        .attr("height", d => innerH - yMini(d[model] || 0))
        .transition()
        .duration(900)
        .attr("fill", colors[model]);

      miniBars.exit()
        .transition()
        .duration(200)
        .style("opacity", 0)
        .remove();

      g.select(".x-mini")
        .attr("transform", `translate(0,${innerH})`)
        .call(
          d3.axisBottom(xMini)
            .tickFormat(d3.timeFormat("%b"))
            .tickSizeOuter(0)
        )
        .selectAll("text")
        .style("font-size", "9px");

      g.select(".y-mini").call(d3.axisLeft(yMini).ticks(6));

      tooltip
        .style("left", event.pageX - 120 + "px")
        .style("top", event.pageY + 20 + "px")
        .style("opacity", 1);
    };

    const moveTooltip = (event) => {
      tooltip.style("left", event.pageX - 120 + "px");
      tooltip.style("top", event.pageY + 20 + "px");
    };

    const hideTooltip = () => tooltip.style("opacity", 0);

    const layers = main
      .selectAll(".layer")
      .data(stacked)
      .enter()
      .append("path")
      .attr("class", "layer")
      .attr("d", area)
      .attr("fill", (d) => colors[d.key])
      .attr("opacity", 0.8);

    layers
      .on("mouseover", (event, d) => {
        if (!d || !d.key) return;
        showTooltip(d.key, event);
      })
      .on("mousemove", (event) => {
        moveTooltip(event);
      })
      .on("mouseout", () => {
        hideTooltip();
      });

    const legend = svg
      .append("g")
      .attr("transform", `translate(${margin.left + width + 20},${margin.top})`);

    const legendItem = legend
      .selectAll(".legend-item")
      .data(llmModels.slice().reverse())
      .enter()
      .append("g")
      .attr("class", "legend-item")
      .attr("transform", (_, i) => `translate(0, ${i * 25})`);

    legendItem
      .append("rect")
      .attr("width", 18)
      .attr("height", 18)
      .attr("fill", (d) => colors[d]);

    legendItem
      .append("text")
      .attr("x", 24)
      .attr("y", 9)
      .attr("dy", "0.35em")
      .style("font-size", "12px")
      .text((d) => d);
  }

  render() {
    return (
      <svg
        className="svg_parent"
        style={{ width: 600, height: 500, marginTop: "60px" }}
      ></svg>
    );
  }
}

export default InteractiveStreamGraph;